// scripts/fetch-photos.ts が作るファイル。手で編集しない。
// 場所の id → Wikimedia Commons の写真（作者とライセンスを写真のそばに出す）
import type { Photo } from '../domain/photo.ts';

export const PLACE_PHOTOS: Readonly<Record<string, Photo>> = {
  "node/10608062347": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Shidami_Kofungun_Experience_Museum%2C_Kamishidami_Moriyama_Ward_Nagoya_2019.jpg/960px-Shidami_Kofungun_Experience_Museum%2C_Kamishidami_Moriyama_Ward_Nagoya_2019.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Shidami_Kofungun_Experience_Museum%2C_Kamishidami_Moriyama_Ward_Nagoya_2019.jpg/250px-Shidami_Kofungun_Experience_Museum%2C_Kamishidami_Moriyama_Ward_Nagoya_2019.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Shidami_Kofungun_Experience_Museum,_Kamishidami_Moriyama_Ward_Nagoya_2019.jpg",
    "author": "Tomio344456",
    "license": "CC BY-SA 4.0"
  },
  "node/11663522219": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Messenger_Bike_of_Postal_Museum_Japan.jpg/960px-Messenger_Bike_of_Postal_Museum_Japan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Messenger_Bike_of_Postal_Museum_Japan.jpg/250px-Messenger_Bike_of_Postal_Museum_Japan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Messenger_Bike_of_Postal_Museum_Japan.jpg",
    "author": "あかれぎ",
    "license": "CC BY-SA 4.0"
  },
  "node/1166402855": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Ibaraki_Nature_Museum_entrance.jpg/960px-Ibaraki_Nature_Museum_entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Ibaraki_Nature_Museum_entrance.jpg/250px-Ibaraki_Nature_Museum_entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 479,
    "page": "https://commons.wikimedia.org/wiki/File:Ibaraki_Nature_Museum_entrance.jpg",
    "author": "photo: Qurren ( talk ) Taken with Canon PowerShot G9 X",
    "license": "CC BY-SA 3.0"
  },
  "node/12193590953": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Satsuki_and_Mei%E2%80%99s_House_from_observation_platform_-_1.jpg/960px-Satsuki_and_Mei%E2%80%99s_House_from_observation_platform_-_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Satsuki_and_Mei%E2%80%99s_House_from_observation_platform_-_1.jpg/250px-Satsuki_and_Mei%E2%80%99s_House_from_observation_platform_-_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Satsuki_and_Mei%E2%80%99s_House_from_observation_platform_-_1.jpg",
    "author": "Kyu3",
    "license": "CC BY-SA 4.0"
  },
  "node/12385607163": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Mogi-Honke_Museum_of_Art.JPG/960px-Mogi-Honke_Museum_of_Art.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Mogi-Honke_Museum_of_Art.JPG/250px-Mogi-Honke_Museum_of_Art.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Mogi-Honke_Museum_of_Art.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/12541374174": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Kobe_city_koiso_memorial_museum_of_art02s3200.jpg/960px-Kobe_city_koiso_memorial_museum_of_art02s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Kobe_city_koiso_memorial_museum_of_art02s3200.jpg/250px-Kobe_city_koiso_memorial_museum_of_art02s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Kobe_city_koiso_memorial_museum_of_art02s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/12558465388": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/AEON_Mall_Kurashiki.jpg/960px-AEON_Mall_Kurashiki.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/AEON_Mall_Kurashiki.jpg/250px-AEON_Mall_Kurashiki.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:AEON_Mall_Kurashiki.jpg",
    "author": "Phronimoi",
    "license": "CC BY-SA 3.0"
  },
  "node/12818799098": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/Nagoya_Castle%28Larger%29.jpg/960px-Nagoya_Castle%28Larger%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/Nagoya_Castle%28Larger%29.jpg/250px-Nagoya_Castle%28Larger%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Nagoya_Castle(Larger).jpg",
    "author": "Base64",
    "license": "CC BY-SA 3.0"
  },
  "node/13388509601": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Osaka_Castle_Nishinomaru_Garden_April_2005.JPG/960px-Osaka_Castle_Nishinomaru_Garden_April_2005.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Osaka_Castle_Nishinomaru_Garden_April_2005.JPG/250px-Osaka_Castle_Nishinomaru_Garden_April_2005.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Osaka_Castle_Nishinomaru_Garden_April_2005.JPG",
    "author": "Wikimedia Commons",
    "license": "Public domain"
  },
  "node/1347101614": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Gimnasium_of_Inagi_City_200904.jpg/960px-Gimnasium_of_Inagi_City_200904.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Gimnasium_of_Inagi_City_200904.jpg/250px-Gimnasium_of_Inagi_City_200904.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 404,
    "page": "https://commons.wikimedia.org/wiki/File:Gimnasium_of_Inagi_City_200904.jpg",
    "author": "Nikm",
    "license": "Public domain"
  },
  "node/1411232428": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/MOVIX_kurashiki_2017.jpg/960px-MOVIX_kurashiki_2017.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/MOVIX_kurashiki_2017.jpg/250px-MOVIX_kurashiki_2017.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:MOVIX_kurashiki_2017.jpg",
    "author": "ポトリ",
    "license": "CC BY-SA 4.0"
  },
  "node/1420166470": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Hibikinomori.JPG/960px-Hibikinomori.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Hibikinomori.JPG/250px-Hibikinomori.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hibikinomori.JPG",
    "author": "金士明",
    "license": "CC BY-SA 3.0"
  },
  "node/1420170528": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Historical_Museum_of_Ranzan_01.JPG/960px-Historical_Museum_of_Ranzan_01.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Historical_Museum_of_Ranzan_01.JPG/250px-Historical_Museum_of_Ranzan_01.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Historical_Museum_of_Ranzan_01.JPG",
    "author": "Tak1701d",
    "license": "CC BY-SA 3.0"
  },
  "node/1420170558": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/Museum_of_Modern_Art_Saitama_2010.jpg/960px-Museum_of_Modern_Art_Saitama_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/Museum_of_Modern_Art_Saitama_2010.jpg/250px-Museum_of_Modern_Art_Saitama_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 482,
    "page": "https://commons.wikimedia.org/wiki/File:Museum_of_Modern_Art_Saitama_2010.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "node/1420192352": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/Saitamaprefecturalmusuemofsakitamaancientburialmound-outside-may2011.jpg/960px-Saitamaprefecturalmusuemofsakitamaancientburialmound-outside-may2011.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/Saitamaprefecturalmusuemofsakitamaancientburialmound-outside-may2011.jpg/250px-Saitamaprefecturalmusuemofsakitamaancientburialmound-outside-may2011.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 421,
    "page": "https://commons.wikimedia.org/wiki/File:Saitamaprefecturalmusuemofsakitamaancientburialmound-outside-may2011.jpg",
    "author": "Nesnad",
    "license": "CC BY-SA 3.0"
  },
  "node/1420192397": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/6/65/Ngatoro_Saitamakenritu_sizennohakubutukan_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Ngatoro_Saitamakenritu_sizennohakubutukan_1.jpg/250px-Ngatoro_Saitamakenritu_sizennohakubutukan_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Ngatoro_Saitamakenritu_sizennohakubutukan_1.jpg",
    "author": "京浜にけ",
    "license": "CC BY-SA 3.0"
  },
  "node/1420713158": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/White_tiger2.jpg/960px-White_tiger2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/White_tiger2.jpg/250px-White_tiger2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 438,
    "page": "https://commons.wikimedia.org/wiki/File:White_tiger2.jpg",
    "author": "diloz さん https://www.flickr.com/photos/diloz/",
    "license": "CC BY 2.0"
  },
  "node/1420713236": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/261010_Gunma_Prefectural_Museum_of_History_Takasaki_Japan01s3.jpg/960px-261010_Gunma_Prefectural_Museum_of_History_Takasaki_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/44/261010_Gunma_Prefectural_Museum_of_History_Takasaki_Japan01s3.jpg/250px-261010_Gunma_Prefectural_Museum_of_History_Takasaki_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:261010_Gunma_Prefectural_Museum_of_History_Takasaki_Japan01s3.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "node/1420713267": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/261010_The_Museum_of_Modern_Art%2C_Gunma_Takasaki_Japan04s3.jpg/960px-261010_The_Museum_of_Modern_Art%2C_Gunma_Takasaki_Japan04s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/261010_The_Museum_of_Modern_Art%2C_Gunma_Takasaki_Japan04s3.jpg/250px-261010_The_Museum_of_Modern_Art%2C_Gunma_Takasaki_Japan04s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:261010_The_Museum_of_Modern_Art,_Gunma_Takasaki_Japan04s3.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "node/1420729453": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/1/12/ChibaKenritsuChuoHakubutsukan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/ChibaKenritsuChuoHakubutsukan.jpg/250px-ChibaKenritsuChuoHakubutsukan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:ChibaKenritsuChuoHakubutsukan.jpg",
    "author": "のどごし隊長 ( talk )",
    "license": "CC BY-SA 3.0"
  },
  "node/1420729483": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/Chiba_Museum_of_Science_and_Industry.jpg/960px-Chiba_Museum_of_Science_and_Industry.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/Chiba_Museum_of_Science_and_Industry.jpg/250px-Chiba_Museum_of_Science_and_Industry.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Chiba_Museum_of_Science_and_Industry.jpg",
    "author": "Namazu-tron",
    "license": "CC BY-SA 3.0"
  },
  "node/1420739526": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Abiko_City_Museum_of_Birds.JPG/960px-Abiko_City_Museum_of_Birds.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Abiko_City_Museum_of_Birds.JPG/250px-Abiko_City_Museum_of_Birds.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Abiko_City_Museum_of_Birds.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/1420743883": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/d/d2/%E5%8D%97%E7%B7%8F_2013122110350000.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/%E5%8D%97%E7%B7%8F_2013122110350000.jpg/250px-%E5%8D%97%E7%B7%8F_2013122110350000.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%8D%97%E7%B7%8F_2013122110350000.jpg",
    "author": "耕太郎",
    "license": "CC BY-SA 4.0"
  },
  "node/1420764135": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Chihiro_museum_tokyo_entrance_2009.JPG/960px-Chihiro_museum_tokyo_entrance_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/Chihiro_museum_tokyo_entrance_2009.JPG/250px-Chihiro_museum_tokyo_entrance_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Chihiro_museum_tokyo_entrance_2009.JPG",
    "author": "Kamemaru2000",
    "license": "CC BY-SA 3.0"
  },
  "node/1420765129": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Breeding_staff%2C_Sunshine_Aquarium.jpg/960px-Breeding_staff%2C_Sunshine_Aquarium.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Breeding_staff%2C_Sunshine_Aquarium.jpg/250px-Breeding_staff%2C_Sunshine_Aquarium.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Breeding_staff,_Sunshine_Aquarium.jpg",
    "author": "Motokoka",
    "license": "CC BY-SA 4.0"
  },
  "node/1420765471": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Mitsui_Main_Building_2009.jpg/960px-Mitsui_Main_Building_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Mitsui_Main_Building_2009.jpg/250px-Mitsui_Main_Building_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 510,
    "page": "https://commons.wikimedia.org/wiki/File:Mitsui_Main_Building_2009.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "node/1420766084": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/5/55/Setagaya_bungakukan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Setagaya_bungakukan.JPG/250px-Setagaya_bungakukan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Setagaya_bungakukan.JPG",
    "author": "松茸",
    "license": "CC BY-SA 4.0"
  },
  "node/1420766113": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5d/Setagaya_Art_Museum.jpg/960px-Setagaya_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5d/Setagaya_Art_Museum.jpg/250px-Setagaya_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Setagaya_Art_Museum.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "node/1420766636": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Gotoh_Museum.JPG/960px-Gotoh_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Gotoh_Museum.JPG/250px-Gotoh_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Gotoh_Museum.JPG",
    "author": "Bamse",
    "license": "CC BY-SA 3.0"
  },
  "node/1420766922": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/Izu_Oshima_Volcano_Museum.jpg/960px-Izu_Oshima_Volcano_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/Izu_Oshima_Volcano_Museum.jpg/250px-Izu_Oshima_Volcano_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 453,
    "page": "https://commons.wikimedia.org/wiki/File:Izu_Oshima_Volcano_Museum.jpg",
    "author": "Yoshi Canopus",
    "license": "CC BY-SA 4.0"
  },
  "node/1420767670": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Hachioji_City_Children%27s_Museum_of_Science.JPG/960px-Hachioji_City_Children%27s_Museum_of_Science.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Hachioji_City_Children%27s_Museum_of_Science.JPG/250px-Hachioji_City_Children%27s_Museum_of_Science.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hachioji_City_Children%27s_Museum_of_Science.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/1420767889": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Kitte_no_Hakubutsukan.JPG/960px-Kitte_no_Hakubutsukan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Kitte_no_Hakubutsukan.JPG/250px-Kitte_no_Hakubutsukan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kitte_no_Hakubutsukan.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/1420770935": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Printing-museum.jpg/960px-Printing-museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Printing-museum.jpg/250px-Printing-museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Printing-museum.jpg",
    "author": "Dddeco at Japanese Wikipedia",
    "license": "CC BY-SA 3.0"
  },
  "node/1420771074": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/CleopatraVIICoin.jpg/960px-CleopatraVIICoin.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/CleopatraVIICoin.jpg/250px-CleopatraVIICoin.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 634,
    "page": "https://commons.wikimedia.org/wiki/File:CleopatraVIICoin.jpg",
    "author": "PHGCOM",
    "license": "CC BY-SA 3.0"
  },
  "node/1420771103": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Taito-Ku_Calligraphy_Museum.JPG/960px-Taito-Ku_Calligraphy_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Taito-Ku_Calligraphy_Museum.JPG/250px-Taito-Ku_Calligraphy_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Taito-Ku_Calligraphy_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/1420771159": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/%E5%90%89%E5%B7%9D%E8%8B%B1%E6%B2%BB%E8%A8%98%E5%BF%B5%E9%A4%A8_-_panoramio.jpg/960px-%E5%90%89%E5%B7%9D%E8%8B%B1%E6%B2%BB%E8%A8%98%E5%BF%B5%E9%A4%A8_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/%E5%90%89%E5%B7%9D%E8%8B%B1%E6%B2%BB%E8%A8%98%E5%BF%B5%E9%A4%A8_-_panoramio.jpg/250px-%E5%90%89%E5%B7%9D%E8%8B%B1%E6%B2%BB%E8%A8%98%E5%BF%B5%E9%A4%A8_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%90%89%E5%B7%9D%E8%8B%B1%E6%B2%BB%E8%A8%98%E5%BF%B5%E9%A4%A8_-_panoramio.jpg",
    "author": "kob11511",
    "license": "CC BY 3.0"
  },
  "node/1420772465": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/%E5%A4%9A%E6%91%A9%E5%85%AD%E9%83%BD%E7%A7%91%E5%AD%A6%E9%A4%A8.JPG/960px-%E5%A4%9A%E6%91%A9%E5%85%AD%E9%83%BD%E7%A7%91%E5%AD%A6%E9%A4%A8.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/%E5%A4%9A%E6%91%A9%E5%85%AD%E9%83%BD%E7%A7%91%E5%AD%A6%E9%A4%A8.JPG/250px-%E5%A4%9A%E6%91%A9%E5%85%AD%E9%83%BD%E7%A7%91%E5%AD%A6%E9%A4%A8.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%A4%9A%E6%91%A9%E5%85%AD%E9%83%BD%E7%A7%91%E5%AD%A6%E9%A4%A8.JPG",
    "author": "Fujie0511",
    "license": "CC BY-SA 4.0"
  },
  "node/1420772919": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/Okura-Shukokan-01.jpg/960px-Okura-Shukokan-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/Okura-Shukokan-01.jpg/250px-Okura-Shukokan-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Okura-Shukokan-01.jpg",
    "author": "Rs1421",
    "license": "CC BY-SA 3.0"
  },
  "node/1420774314": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Ryushi_Memorial_Museum_of_Art.jpg/960px-Ryushi_Memorial_Museum_of_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Ryushi_Memorial_Museum_of_Art.jpg/250px-Ryushi_Memorial_Museum_of_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Ryushi_Memorial_Museum_of_Art.jpg",
    "author": "Doricono",
    "license": "CC BY-SA 4.0"
  },
  "node/1420780641": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Furusato_History_Museum%2C_Bunkyo_02.jpg/960px-Furusato_History_Museum%2C_Bunkyo_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Furusato_History_Museum%2C_Bunkyo_02.jpg/250px-Furusato_History_Museum%2C_Bunkyo_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 471,
    "page": "https://commons.wikimedia.org/wiki/File:Furusato_History_Museum,_Bunkyo_02.jpg",
    "author": "Braveheart",
    "license": "CC BY-SA 4.0"
  },
  "node/1420780821": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Shinjuku_historical_museum_2009.JPG/960px-Shinjuku_historical_museum_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Shinjuku_historical_museum_2009.JPG/250px-Shinjuku_historical_museum_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Shinjuku_historical_museum_2009.JPG",
    "author": "Kamemaru2000",
    "license": "CC BY-SA 3.0"
  },
  "node/1420781418": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Emperor_Showa_Memorial_Museum_20051213.jpg/960px-Emperor_Showa_Memorial_Museum_20051213.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Emperor_Showa_Memorial_Museum_20051213.jpg/250px-Emperor_Showa_Memorial_Museum_20051213.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Emperor_Showa_Memorial_Museum_20051213.jpg",
    "author": "al-hayat",
    "license": "CC BY 2.0"
  },
  "node/1420782243": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Hachioji_MurauchiMuseum_Entrance.jpg/960px-Hachioji_MurauchiMuseum_Entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Hachioji_MurauchiMuseum_Entrance.jpg/250px-Hachioji_MurauchiMuseum_Entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Hachioji_MurauchiMuseum_Entrance.jpg",
    "author": "Ccgxk",
    "license": "CC BY 4.0"
  },
  "node/1420782618": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/3_Chome-20_Nishishinjuku%2C_Shinjuku-ku%2C_T%C5%8Dky%C5%8D-to_160-0023%2C_Japan_-_panoramio.jpg/960px-3_Chome-20_Nishishinjuku%2C_Shinjuku-ku%2C_T%C5%8Dky%C5%8D-to_160-0023%2C_Japan_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/3_Chome-20_Nishishinjuku%2C_Shinjuku-ku%2C_T%C5%8Dky%C5%8D-to_160-0023%2C_Japan_-_panoramio.jpg/250px-3_Chome-20_Nishishinjuku%2C_Shinjuku-ku%2C_T%C5%8Dky%C5%8D-to_160-0023%2C_Japan_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:3_Chome-20_Nishishinjuku,_Shinjuku-ku,_T%C5%8Dky%C5%8D-to_160-0023,_Japan_-_panoramio.jpg",
    "author": "Nagono",
    "license": "CC BY-SA 3.0"
  },
  "node/1420783697": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/Exterior_of_the_Center_of_the_Tokyo_Raids_and_War_Damage_in_January_2019.jpg/960px-Exterior_of_the_Center_of_the_Tokyo_Raids_and_War_Damage_in_January_2019.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/Exterior_of_the_Center_of_the_Tokyo_Raids_and_War_Damage_in_January_2019.jpg/250px-Exterior_of_the_Center_of_the_Tokyo_Raids_and_War_Damage_in_January_2019.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Exterior_of_the_Center_of_the_Tokyo_Raids_and_War_Damage_in_January_2019.jpg",
    "author": "Nick-D",
    "license": "CC BY-SA 4.0"
  },
  "node/1420783951": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/TokyoFujiArtMuseum2.jpg/960px-TokyoFujiArtMuseum2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/TokyoFujiArtMuseum2.jpg/250px-TokyoFujiArtMuseum2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:TokyoFujiArtMuseum2.jpg",
    "author": "Tanuki32",
    "license": "CC BY-SA 4.0"
  },
  "node/1420785337": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Yumenoshima_Tropical_Greenhouse_Dome.jpg/960px-Yumenoshima_Tropical_Greenhouse_Dome.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/Yumenoshima_Tropical_Greenhouse_Dome.jpg/250px-Yumenoshima_Tropical_Greenhouse_Dome.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 512,
    "page": "https://commons.wikimedia.org/wiki/File:Yumenoshima_Tropical_Greenhouse_Dome.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "node/1420785912": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Tobu_Museum.jpg/960px-Tobu_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Tobu_Museum.jpg/250px-Tobu_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tobu_Museum.jpg",
    "author": "Lover of Romance",
    "license": "Public domain"
  },
  "node/1420786033": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/07/Matsuoka_Museum_of_Art_%2865130%29.jpg/960px-Matsuoka_Museum_of_Art_%2865130%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/07/Matsuoka_Museum_of_Art_%2865130%29.jpg/250px-Matsuoka_Museum_of_Art_%2865130%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 482,
    "page": "https://commons.wikimedia.org/wiki/File:Matsuoka_Museum_of_Art_(65130).jpg",
    "author": "Syced",
    "license": "CC0"
  },
  "node/1420786102": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Itabashi_Botanical_Garden_2019-02-27_%2801%29.jpg/960px-Itabashi_Botanical_Garden_2019-02-27_%2801%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Itabashi_Botanical_Garden_2019-02-27_%2801%29.jpg/250px-Itabashi_Botanical_Garden_2019-02-27_%2801%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Itabashi_Botanical_Garden_2019-02-27_(01).jpg",
    "author": "妖精書士",
    "license": "CC0"
  },
  "node/1420786660": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Mori_Art_Museum_Entrance_2013.jpg/960px-Mori_Art_Museum_Entrance_2013.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Mori_Art_Museum_Entrance_2013.jpg/250px-Mori_Art_Museum_Entrance_2013.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 477,
    "page": "https://commons.wikimedia.org/wiki/File:Mori_Art_Museum_Entrance_2013.jpg",
    "author": "Wing1990hk",
    "license": "CC BY 3.0"
  },
  "node/1420787682": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/NakagawaFunababbsho.JPG/960px-NakagawaFunababbsho.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/NakagawaFunababbsho.JPG/250px-NakagawaFunababbsho.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:NakagawaFunababbsho.JPG",
    "author": "Asasa198",
    "license": "CC BY-SA 3.0"
  },
  "node/1420787694": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Fukagawa_Edo_Museum.JPG/960px-Fukagawa_Edo_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Fukagawa_Edo_Museum.JPG/250px-Fukagawa_Edo_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Fukagawa_Edo_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/1420787712": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Basho_kinenkan.jpg/960px-Basho_kinenkan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Basho_kinenkan.jpg/250px-Basho_kinenkan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Basho_kinenkan.jpg",
    "author": "Elmo rainy day",
    "license": "CC BY 3.0"
  },
  "node/1420789431": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Museum_of_Logistics.JPG/960px-Museum_of_Logistics.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/Museum_of_Logistics.JPG/250px-Museum_of_Logistics.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Museum_of_Logistics.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/1420789601": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/a/a4/MOMAT_FilmCenter.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/MOMAT_FilmCenter.jpg/250px-MOMAT_FilmCenter.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:MOMAT_FilmCenter.jpg",
    "author": "Jmho",
    "license": "CC0"
  },
  "node/1420790339": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Hatakeyama_Memorial_Museum.JPG/960px-Hatakeyama_Memorial_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Hatakeyama_Memorial_Museum.JPG/250px-Hatakeyama_Memorial_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hatakeyama_Memorial_Museum.JPG",
    "author": "Elmo rainy day",
    "license": "CC BY-SA 3.0"
  },
  "node/1420797074": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Mus%C3%A9e_Tomo_-_Tokyo%2C_Japan_-_DSC06684.JPG/960px-Mus%C3%A9e_Tomo_-_Tokyo%2C_Japan_-_DSC06684.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Mus%C3%A9e_Tomo_-_Tokyo%2C_Japan_-_DSC06684.JPG/250px-Mus%C3%A9e_Tomo_-_Tokyo%2C_Japan_-_DSC06684.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 960,
    "page": "https://commons.wikimedia.org/wiki/File:Mus%C3%A9e_Tomo_-_Tokyo,_Japan_-_DSC06684.JPG",
    "author": "Daderot",
    "license": "CC0"
  },
  "node/1420797177": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Katsushika_City_Museum.JPG/960px-Katsushika_City_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Katsushika_City_Museum.JPG/250px-Katsushika_City_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Katsushika_City_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/1420797958": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Mushakoji_Saneatsu_Memorial_Museum_entrance.jpg/960px-Mushakoji_Saneatsu_Memorial_Museum_entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/49/Mushakoji_Saneatsu_Memorial_Museum_entrance.jpg/250px-Mushakoji_Saneatsu_Memorial_Museum_entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Mushakoji_Saneatsu_Memorial_Museum_entrance.jpg",
    "author": "Kirin7739",
    "license": "CC0"
  },
  "node/1420798495": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Adachi_Museum.JPG/960px-Adachi_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Adachi_Museum.JPG/250px-Adachi_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Adachi_Museum.JPG",
    "author": "Ebiebi2",
    "license": "CC BY-SA 3.0"
  },
  "node/1420799336": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Baseball_Hall_of_Fame_and_Museum_%28Japan%29_Entrance.jpg/960px-Baseball_Hall_of_Fame_and_Museum_%28Japan%29_Entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Baseball_Hall_of_Fame_and_Museum_%28Japan%29_Entrance.jpg/250px-Baseball_Hall_of_Fame_and_Museum_%28Japan%29_Entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Baseball_Hall_of_Fame_and_Museum_(Japan)_Entrance.jpg",
    "author": "Kaidai",
    "license": "CC BY-SA 4.0"
  },
  "node/1420813339": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Yokohama_Silk_Museum_001.JPG/960px-Yokohama_Silk_Museum_001.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Yokohama_Silk_Museum_001.JPG/250px-Yokohama_Silk_Museum_001.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Yokohama_Silk_Museum_001.JPG",
    "author": "User:Piotrus",
    "license": "CC BY-SA 3.0"
  },
  "node/1420825726": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Museum_of_yokohama_urban_history001.JPG/960px-Museum_of_yokohama_urban_history001.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Museum_of_yokohama_urban_history001.JPG/250px-Museum_of_yokohama_urban_history001.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:Museum_of_yokohama_urban_history001.JPG",
    "author": "Sat666",
    "license": "CC BY-SA 4.0"
  },
  "node/1420830414": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/5/58/Chikyushimin.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Chikyushimin.jpg/250px-Chikyushimin.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 422,
    "page": "https://commons.wikimedia.org/wiki/File:Chikyushimin.jpg",
    "author": "Kouchiumi",
    "license": "CC BY-SA 3.0"
  },
  "node/1420830429": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Kanagawa_Prefectural_Museum_of_Natural_History1.jpg/960px-Kanagawa_Prefectural_Museum_of_Natural_History1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Kanagawa_Prefectural_Museum_of_Natural_History1.jpg/250px-Kanagawa_Prefectural_Museum_of_Natural_History1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Kanagawa_Prefectural_Museum_of_Natural_History1.jpg",
    "author": "KENPEI",
    "license": "CC BY-SA 4.0"
  },
  "node/1420830439": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/%E7%A5%9E%E5%A5%88%E5%B7%9D%E7%9C%8C%E7%AB%8B%E9%87%91%E6%B2%A2%E6%96%87%E5%BA%AB_-_panoramio_%281%29.jpg/960px-%E7%A5%9E%E5%A5%88%E5%B7%9D%E7%9C%8C%E7%AB%8B%E9%87%91%E6%B2%A2%E6%96%87%E5%BA%AB_-_panoramio_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/%E7%A5%9E%E5%A5%88%E5%B7%9D%E7%9C%8C%E7%AB%8B%E9%87%91%E6%B2%A2%E6%96%87%E5%BA%AB_-_panoramio_%281%29.jpg/250px-%E7%A5%9E%E5%A5%88%E5%B7%9D%E7%9C%8C%E7%AB%8B%E9%87%91%E6%B2%A2%E6%96%87%E5%BA%AB_-_panoramio_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E7%A5%9E%E5%A5%88%E5%B7%9D%E7%9C%8C%E7%AB%8B%E9%87%91%E6%B2%A2%E6%96%87%E5%BA%AB_-_panoramio_(1).jpg",
    "author": "ex-h20g-fan",
    "license": "CC BY 3.0"
  },
  "node/1420832580": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Chigasaki_City_Art_museum.jpg/960px-Chigasaki_City_Art_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Chigasaki_City_Art_museum.jpg/250px-Chigasaki_City_Art_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Chigasaki_City_Art_museum.jpg",
    "author": "Suikotei",
    "license": "CC BY-SA 4.0"
  },
  "node/1420929245": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Muro_Saisei_Kinenkan_Museum001.jpg/960px-Muro_Saisei_Kinenkan_Museum001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Muro_Saisei_Kinenkan_Museum001.jpg/250px-Muro_Saisei_Kinenkan_Museum001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Muro_Saisei_Kinenkan_Museum001.jpg",
    "author": "金沢市",
    "license": "CC BY 2.1 jp"
  },
  "node/1420933547": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Ishikawa_Prefecture_Notojima_Glass_Art_Museum.jpg/960px-Ishikawa_Prefecture_Notojima_Glass_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Ishikawa_Prefecture_Notojima_Glass_Art_Museum.jpg/250px-Ishikawa_Prefecture_Notojima_Glass_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Ishikawa_Prefecture_Notojima_Glass_Art_Museum.jpg",
    "author": "小石川人晃",
    "license": "CC BY-SA 4.0"
  },
  "node/1420933594": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/%E9%8A%AD%E5%B1%8B%E4%BA%94%E5%85%B5%E8%A1%9B%E8%A8%98%E5%BF%B5%E9%A4%A8.jpg/960px-%E9%8A%AD%E5%B1%8B%E4%BA%94%E5%85%B5%E8%A1%9B%E8%A8%98%E5%BF%B5%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/%E9%8A%AD%E5%B1%8B%E4%BA%94%E5%85%B5%E8%A1%9B%E8%A8%98%E5%BF%B5%E9%A4%A8.jpg/250px-%E9%8A%AD%E5%B1%8B%E4%BA%94%E5%85%B5%E8%A1%9B%E8%A8%98%E5%BF%B5%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E9%8A%AD%E5%B1%8B%E4%BA%94%E5%85%B5%E8%A1%9B%E8%A8%98%E5%BF%B5%E9%A4%A8.jpg",
    "author": "Whatsfb",
    "license": "CC BY-SA 4.0"
  },
  "node/1420949280": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Fukui_City_Atagozaka_Tea_Ceremony_Museum01bs3200.jpg/960px-Fukui_City_Atagozaka_Tea_Ceremony_Museum01bs3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Fukui_City_Atagozaka_Tea_Ceremony_Museum01bs3200.jpg/250px-Fukui_City_Atagozaka_Tea_Ceremony_Museum01bs3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Fukui_City_Atagozaka_Tea_Ceremony_Museum01bs3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1420949543": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Fukui_Prefectural_Dinosaur_Museum_20231217.jpg/960px-Fukui_Prefectural_Dinosaur_Museum_20231217.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Fukui_Prefectural_Dinosaur_Museum_20231217.jpg/250px-Fukui_Prefectural_Dinosaur_Museum_20231217.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Fukui_Prefectural_Dinosaur_Museum_20231217.jpg",
    "author": "Totti",
    "license": "CC BY-SA 4.0"
  },
  "node/1420949905": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Echizengani_museum.JPG/960px-Echizengani_museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Echizengani_museum.JPG/250px-Echizengani_museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Echizengani_museum.JPG",
    "author": "Opqr",
    "license": "CC BY-SA 4.0"
  },
  "node/1420949924": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Matsushima_Aquarium2.JPG/960px-Matsushima_Aquarium2.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Matsushima_Aquarium2.JPG/250px-Matsushima_Aquarium2.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Matsushima_Aquarium2.JPG",
    "author": "Tomomori",
    "license": "CC BY-SA 3.0"
  },
  "node/1420975611": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Paramita_museum.jpg/960px-Paramita_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Paramita_museum.jpg/250px-Paramita_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Paramita_museum.jpg",
    "author": "Lumi iori",
    "license": "CC BY-SA 4.0"
  },
  "node/1420976524": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Hiroshige_Museum_of_Art%2CEna.jpg/960px-Hiroshige_Museum_of_Art%2CEna.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Hiroshige_Museum_of_Art%2CEna.jpg/250px-Hiroshige_Museum_of_Art%2CEna.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hiroshige_Museum_of_Art,Ena.jpg",
    "author": "Opqr",
    "license": "CC BY-SA 4.0"
  },
  "node/1420977377": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/10/Izumitoseapala-2016.jpg/960px-Izumitoseapala-2016.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/10/Izumitoseapala-2016.jpg/250px-Izumitoseapala-2016.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Izumitoseapala-2016.jpg",
    "author": "oki2_yui",
    "license": "Public domain"
  },
  "node/1420977549": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Sano_Art_Museum.jpg/960px-Sano_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Sano_Art_Museum.jpg/250px-Sano_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Sano_Art_Museum.jpg",
    "author": "Ennui",
    "license": "CC BY-SA 4.0"
  },
  "node/1420978567": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Kani_Local_Museum.jpg/960px-Kani_Local_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Kani_Local_Museum.jpg/250px-Kani_Local_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 424,
    "page": "https://commons.wikimedia.org/wiki/File:Kani_Local_Museum.jpg",
    "author": "mrkmksk",
    "license": "CC BY-SA 4.0"
  },
  "node/1420980742": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/%E5%A4%A7%E5%9E%A3%E5%B8%82%E4%B8%8A%E7%9F%B3%E6%B4%A5%E9%83%B7%E5%9C%9F%E8%B3%87%E6%96%99%E9%A4%A8.jpg/960px-%E5%A4%A7%E5%9E%A3%E5%B8%82%E4%B8%8A%E7%9F%B3%E6%B4%A5%E9%83%B7%E5%9C%9F%E8%B3%87%E6%96%99%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/%E5%A4%A7%E5%9E%A3%E5%B8%82%E4%B8%8A%E7%9F%B3%E6%B4%A5%E9%83%B7%E5%9C%9F%E8%B3%87%E6%96%99%E9%A4%A8.jpg/250px-%E5%A4%A7%E5%9E%A3%E5%B8%82%E4%B8%8A%E7%9F%B3%E6%B4%A5%E9%83%B7%E5%9C%9F%E8%B3%87%E6%96%99%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%A4%A7%E5%9E%A3%E5%B8%82%E4%B8%8A%E7%9F%B3%E6%B4%A5%E9%83%B7%E5%9C%9F%E8%B3%87%E6%96%99%E9%A4%A8.jpg",
    "author": "運動会プロテインパワー",
    "license": "CC BY-SA 4.0"
  },
  "node/1420982433": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Gifu_Prefectural_Museum_1.JPG/960px-Gifu_Prefectural_Museum_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Gifu_Prefectural_Museum_1.JPG/250px-Gifu_Prefectural_Museum_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:Gifu_Prefectural_Museum_1.JPG",
    "author": "Hide-sp",
    "license": "CC BY-SA 3.0"
  },
  "node/1420982531": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Museum_of_modern_ceramic_art_gifu.jpg/960px-Museum_of_modern_ceramic_art_gifu.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Museum_of_modern_ceramic_art_gifu.jpg/250px-Museum_of_modern_ceramic_art_gifu.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Museum_of_modern_ceramic_art_gifu.jpg",
    "author": "コヲダ",
    "license": "CC BY-SA 4.0"
  },
  "node/1420982551": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/THE_MUSEUM_OF_FINE_ARTS%2CGIFU_1.JPG/960px-THE_MUSEUM_OF_FINE_ARTS%2CGIFU_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/THE_MUSEUM_OF_FINE_ARTS%2CGIFU_1.JPG/250px-THE_MUSEUM_OF_FINE_ARTS%2CGIFU_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:THE_MUSEUM_OF_FINE_ARTS,GIFU_1.JPG",
    "author": "Hide-sp",
    "license": "CC BY-SA 3.0"
  },
  "node/1421000008": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/%E8%8A%AD%E8%95%89%E7%BF%81%E8%A8%98%E5%BF%B5%E9%A4%A8_1.JPG/960px-%E8%8A%AD%E8%95%89%E7%BF%81%E8%A8%98%E5%BF%B5%E9%A4%A8_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/%E8%8A%AD%E8%95%89%E7%BF%81%E8%A8%98%E5%BF%B5%E9%A4%A8_1.JPG/250px-%E8%8A%AD%E8%95%89%E7%BF%81%E8%A8%98%E5%BF%B5%E9%A4%A8_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E8%8A%AD%E8%95%89%E7%BF%81%E8%A8%98%E5%BF%B5%E9%A4%A8_1.JPG",
    "author": "Hide-sp",
    "license": "CC BY-SA 3.0"
  },
  "node/1421001567": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Suzuka_Municipal_Museum_of_Archaeology_gaikan.JPG/960px-Suzuka_Municipal_Museum_of_Archaeology_gaikan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Suzuka_Municipal_Museum_of_Archaeology_gaikan.JPG/250px-Suzuka_Municipal_Museum_of_Archaeology_gaikan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 423,
    "page": "https://commons.wikimedia.org/wiki/File:Suzuka_Municipal_Museum_of_Archaeology_gaikan.JPG",
    "author": "Saigen Jiro",
    "license": "CC0"
  },
  "node/1421003343": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/231007_MOA_Museum_of_Art_Atami_Japan09s3.jpg/960px-231007_MOA_Museum_of_Art_Atami_Japan09s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/231007_MOA_Museum_of_Art_Atami_Japan09s3.jpg/250px-231007_MOA_Museum_of_Art_Atami_Japan09s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:231007_MOA_Museum_of_Art_Atami_Japan09s3.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "node/1422963059": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6b/Genji_museum09s3s4380.jpg/960px-Genji_museum09s3s4380.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6b/Genji_museum09s3s4380.jpg/250px-Genji_museum09s3s4380.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Genji_museum09s3s4380.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1422985998": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Izumi-Kubosou001NEW.JPG/960px-Izumi-Kubosou001NEW.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Izumi-Kubosou001NEW.JPG/250px-Izumi-Kubosou001NEW.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Izumi-Kubosou001NEW.JPG",
    "author": "阪神強いな at Japanese Wikipedia",
    "license": "CC BY-SA 3.0"
  },
  "node/1423054153": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Hyogo_Prefectural_Flower_Center_Kasai_Japan22n.jpg/960px-Hyogo_Prefectural_Flower_Center_Kasai_Japan22n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Hyogo_Prefectural_Flower_Center_Kasai_Japan22n.jpg/250px-Hyogo_Prefectural_Flower_Center_Kasai_Japan22n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Hyogo_Prefectural_Flower_Center_Kasai_Japan22n.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423054276": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Hyogo_Prefectural_Museum_of_History01s3872.jpg/960px-Hyogo_Prefectural_Museum_of_History01s3872.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Hyogo_Prefectural_Museum_of_History01s3872.jpg/250px-Hyogo_Prefectural_Museum_of_History01s3872.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Hyogo_Prefectural_Museum_of_History01s3872.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423054556": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/The_Philatelic_Culture_Museum_Arima_Kobe02n3200.jpg/960px-The_Philatelic_Culture_Museum_Arima_Kobe02n3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/The_Philatelic_Culture_Museum_Arima_Kobe02n3200.jpg/250px-The_Philatelic_Culture_Museum_Arima_Kobe02n3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:The_Philatelic_Culture_Museum_Arima_Kobe02n3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423057512": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Yamato_Bunkakan01s4592.jpg/960px-Yamato_Bunkakan01s4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Yamato_Bunkakan01s4592.jpg/250px-Yamato_Bunkakan01s4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Yamato_Bunkakan01s4592.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423058084": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Tenri_sanko-kan01s3200.jpg/960px-Tenri_sanko-kan01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Tenri_sanko-kan01s3200.jpg/250px-Tenri_sanko-kan01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Tenri_sanko-kan01s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423058418": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/5/57/Nabunken-asuka.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/57/Nabunken-asuka.jpg/250px-Nabunken-asuka.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Nabunken-asuka.jpg",
    "author": "Terumasa",
    "license": "CC BY-SA 3.0"
  },
  "node/1423058768": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Himeji_City_Aquarium_Himeji_Hyogo_pref_Japan01n.jpg/960px-Himeji_City_Aquarium_Himeji_Hyogo_pref_Japan01n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Himeji_City_Aquarium_Himeji_Hyogo_pref_Japan01n.jpg/250px-Himeji_City_Aquarium_Himeji_Hyogo_pref_Japan01n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Himeji_City_Aquarium_Himeji_Hyogo_pref_Japan01n.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423058798": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Himeji_City_Museum_of_Art20bs4480.jpg/960px-Himeji_City_Museum_of_Art20bs4480.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f9/Himeji_City_Museum_of_Art20bs4480.jpg/250px-Himeji_City_Museum_of_Art20bs4480.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Himeji_City_Museum_of_Art20bs4480.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423058869": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Himeji_City_Museum_of_Literature04s3872.jpg/960px-Himeji_City_Museum_of_Literature04s3872.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/85/Himeji_City_Museum_of_Literature04s3872.jpg/250px-Himeji_City_Museum_of_Literature04s3872.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Himeji_City_Museum_of_Literature04s3872.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423058941": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/%E5%A7%AB%E8%B7%AF%E7%A7%91%E5%AD%A6%E9%A4%A8.jpg/960px-%E5%A7%AB%E8%B7%AF%E7%A7%91%E5%AD%A6%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/%E5%A7%AB%E8%B7%AF%E7%A7%91%E5%AD%A6%E9%A4%A8.jpg/250px-%E5%A7%AB%E8%B7%AF%E7%A7%91%E5%AD%A6%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 381,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%A7%AB%E8%B7%AF%E7%A7%91%E5%AD%A6%E9%A4%A8.jpg",
    "author": "Akkie007",
    "license": "CC BY-SA 3.0"
  },
  "node/1423060911": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/City_Museum_Ono_Hyogo01s5s3200.jpg/960px-City_Museum_Ono_Hyogo01s5s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/City_Museum_Ono_Hyogo01s5s3200.jpg/250px-City_Museum_Ono_Hyogo01s5s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:City_Museum_Ono_Hyogo01s5s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423079203": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/Kobe_fashion_museum03bs3200.jpg/960px-Kobe_fashion_museum03bs3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/Kobe_fashion_museum03bs3200.jpg/250px-Kobe_fashion_museum03bs3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Kobe_fashion_museum03bs3200.jpg",
    "author": "Wikimedia Commons",
    "license": "CC BY 2.5"
  },
  "node/1423087613": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Yonago_City_Museum_of_Art02nt3200.jpg/960px-Yonago_City_Museum_of_Art02nt3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Yonago_City_Museum_of_Art02nt3200.jpg/250px-Yonago_City_Museum_of_Art02nt3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Yonago_City_Museum_of_Art02nt3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423090893": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Nishinomiya-Shell-Museum-2015080801.jpg/960px-Nishinomiya-Shell-Museum-2015080801.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Nishinomiya-Shell-Museum-2015080801.jpg/250px-Nishinomiya-Shell-Museum-2015080801.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Nishinomiya-Shell-Museum-2015080801.jpg",
    "author": "Hasec",
    "license": "CC0"
  },
  "node/1423091116": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Nihon-heso-koen_Station_ag10_14.JPG/960px-Nihon-heso-koen_Station_ag10_14.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Nihon-heso-koen_Station_ag10_14.JPG/250px-Nihon-heso-koen_Station_ag10_14.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Nihon-heso-koen_Station_ag10_14.JPG",
    "author": "Corpse Reviver",
    "license": "CC BY-SA 3.0"
  },
  "node/1423093823": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Takamatsuzuka_Hekigagan.jpg/960px-Takamatsuzuka_Hekigagan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Takamatsuzuka_Hekigagan.jpg/250px-Takamatsuzuka_Hekigagan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Takamatsuzuka_Hekigagan.jpg",
    "author": "KENPEI",
    "license": "CC BY-SA 3.0"
  },
  "node/1423610534": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/160319_Okayama_Orient_Museum_Okayama_Japan02n.jpg/960px-160319_Okayama_Orient_Museum_Okayama_Japan02n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/160319_Okayama_Orient_Museum_Okayama_Japan02n.jpg/250px-160319_Okayama_Orient_Museum_Okayama_Japan02n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:160319_Okayama_Orient_Museum_Okayama_Japan02n.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "node/1423611098": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/250505_Okayama_Prefectural_Museum_of_Art_Okayama_Japan01s3.jpg/960px-250505_Okayama_Prefectural_Museum_of_Art_Okayama_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/250505_Okayama_Prefectural_Museum_of_Art_Okayama_Japan01s3.jpg/250px-250505_Okayama_Prefectural_Museum_of_Art_Okayama_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:250505_Okayama_Prefectural_Museum_of_Art_Okayama_Japan01s3.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "node/1423611688": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Public_aquariums_in_Aquas.JPG/960px-Public_aquariums_in_Aquas.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Public_aquariums_in_Aquas.JPG/250px-Public_aquariums_in_Aquas.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Public_aquariums_in_Aquas.JPG",
    "author": "SR EXR",
    "license": "Public domain"
  },
  "node/1423611693": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Shimane_Prefectural_Sanbe_Nature_Museum.jpg/960px-Shimane_Prefectural_Sanbe_Nature_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/11/Shimane_Prefectural_Sanbe_Nature_Museum.jpg/250px-Shimane_Prefectural_Sanbe_Nature_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Shimane_Prefectural_Sanbe_Nature_Museum.jpg",
    "author": "さかおり",
    "license": "CC BY-SA 4.0"
  },
  "node/1423616794": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Tsuyama_City_Museum20171126-01.jpg/960px-Tsuyama_City_Museum20171126-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Tsuyama_City_Museum20171126-01.jpg/250px-Tsuyama_City_Museum20171126-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tsuyama_City_Museum20171126-01.jpg",
    "author": "Miya",
    "license": "CC BY-SA 4.0"
  },
  "node/1423626575": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Onomichi_Historical_Museum01s3200.jpg/960px-Onomichi_Historical_Museum01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Onomichi_Historical_Museum01s3200.jpg/250px-Onomichi_Historical_Museum01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Onomichi_Historical_Museum01s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423630174": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/%E5%B0%BE%E9%81%93%E5%B8%82_%E5%9B%A0%E5%B3%B6%E6%9D%91%E4%B8%8A%E6%B0%B4%E8%BB%8D%E5%9F%8E_-_panoramio.jpg/960px-%E5%B0%BE%E9%81%93%E5%B8%82_%E5%9B%A0%E5%B3%B6%E6%9D%91%E4%B8%8A%E6%B0%B4%E8%BB%8D%E5%9F%8E_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/%E5%B0%BE%E9%81%93%E5%B8%82_%E5%9B%A0%E5%B3%B6%E6%9D%91%E4%B8%8A%E6%B0%B4%E8%BB%8D%E5%9F%8E_-_panoramio.jpg/250px-%E5%B0%BE%E9%81%93%E5%B8%82_%E5%9B%A0%E5%B3%B6%E6%9D%91%E4%B8%8A%E6%B0%B4%E8%BB%8D%E5%9F%8E_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 408,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%B0%BE%E9%81%93%E5%B8%82_%E5%9B%A0%E5%B3%B6%E6%9D%91%E4%B8%8A%E6%B0%B4%E8%BB%8D%E5%9F%8E_-_panoramio.jpg",
    "author": "Yoshio Kohara",
    "license": "CC BY 3.0"
  },
  "node/1423638359": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/01/Higashihiroshima_City_Museum_of_Art_2024.jpg/960px-Higashihiroshima_City_Museum_of_Art_2024.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/01/Higashihiroshima_City_Museum_of_Art_2024.jpg/250px-Higashihiroshima_City_Museum_of_Art_2024.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 361,
    "page": "https://commons.wikimedia.org/wiki/File:Higashihiroshima_City_Museum_of_Art_2024.jpg",
    "author": "Two-sands",
    "license": "CC0"
  },
  "node/1423658173": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Tokushima_Prefectural_Museum.JPG/960px-Tokushima_Prefectural_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Tokushima_Prefectural_Museum.JPG/250px-Tokushima_Prefectural_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tokushima_Prefectural_Museum.JPG",
    "author": "TKR85",
    "license": "CC BY-SA 3.0"
  },
  "node/1423658191": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Tokushima_Modern_Art_Museum.JPG/960px-Tokushima_Modern_Art_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Tokushima_Modern_Art_Museum.JPG/250px-Tokushima_Modern_Art_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tokushima_Modern_Art_Museum.JPG",
    "author": "TKR85",
    "license": "CC BY-SA 3.0"
  },
  "node/1423707261": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Marugame_Genichiro-Inokuma_Museum_of_Contemporary_Art_exterior_ac.jpg/960px-Marugame_Genichiro-Inokuma_Museum_of_Contemporary_Art_exterior_ac.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Marugame_Genichiro-Inokuma_Museum_of_Contemporary_Art_exterior_ac.jpg/250px-Marugame_Genichiro-Inokuma_Museum_of_Contemporary_Art_exterior_ac.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Marugame_Genichiro-Inokuma_Museum_of_Contemporary_Art_exterior_ac.jpg",
    "author": "Asturio Cantabrio",
    "license": "CC BY-SA 4.0"
  },
  "node/1423739411": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Masaoka_Shiki_Museum_front.jpg/960px-Masaoka_Shiki_Museum_front.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Masaoka_Shiki_Museum_front.jpg/250px-Masaoka_Shiki_Museum_front.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Masaoka_Shiki_Museum_front.jpg",
    "author": "Tamago915 ( talk )",
    "license": "CC BY-SA 3.0"
  },
  "node/1423756206": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Kyushu_Sangyo_Univ_Art_Museum.JPG/960px-Kyushu_Sangyo_Univ_Art_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1e/Kyushu_Sangyo_Univ_Art_Museum.JPG/250px-Kyushu_Sangyo_Univ_Art_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kyushu_Sangyo_Univ_Art_Museum.JPG",
    "author": "hyolee2",
    "license": "CC BY-SA 3.0"
  },
  "node/1423757231": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/6/6c/Itouzu_zoo_entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Itouzu_zoo_entrance.jpg/250px-Itouzu_zoo_entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Itouzu_zoo_entrance.jpg",
    "author": "Pontafon",
    "license": "CC BY-SA 3.0"
  },
  "node/1423779941": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/%E5%8D%9A%E5%A4%9A%E3%83%AA%E3%83%90%E3%83%AC%E3%82%A4%E3%83%B3%E3%83%A2%E3%83%BC%E3%83%AB_by_TAKASHIMAYA.JPG/960px-%E5%8D%9A%E5%A4%9A%E3%83%AA%E3%83%90%E3%83%AC%E3%82%A4%E3%83%B3%E3%83%A2%E3%83%BC%E3%83%AB_by_TAKASHIMAYA.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/%E5%8D%9A%E5%A4%9A%E3%83%AA%E3%83%90%E3%83%AC%E3%82%A4%E3%83%B3%E3%83%A2%E3%83%BC%E3%83%AB_by_TAKASHIMAYA.JPG/250px-%E5%8D%9A%E5%A4%9A%E3%83%AA%E3%83%90%E3%83%AC%E3%82%A4%E3%83%B3%E3%83%A2%E3%83%BC%E3%83%AB_by_TAKASHIMAYA.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%8D%9A%E5%A4%9A%E3%83%AA%E3%83%90%E3%83%AC%E3%82%A4%E3%83%B3%E3%83%A2%E3%83%BC%E3%83%AB_by_TAKASHIMAYA.JPG",
    "author": "Jojimuke",
    "license": "CC BY-SA 4.0"
  },
  "node/1423781545": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Fukuoka_Museum_of_Art.JPG/960px-Fukuoka_Museum_of_Art.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bd/Fukuoka_Museum_of_Art.JPG/250px-Fukuoka_Museum_of_Art.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Fukuoka_Museum_of_Art.JPG",
    "author": "おんさき at Japanese Wikipedia",
    "license": "CC BY-SA 3.0"
  },
  "node/1423814216": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Inorino-oka_Picture_Book_Museum01s5.jpg/960px-Inorino-oka_Picture_Book_Museum01s5.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Inorino-oka_Picture_Book_Museum01s5.jpg/250px-Inorino-oka_Picture_Book_Museum01s5.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Inorino-oka_Picture_Book_Museum01s5.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/1423820502": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/8/86/NPA070224.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/NPA070224.jpg/250px-NPA070224.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:NPA070224.jpg",
    "author": "ふうけ",
    "license": "CC BY-SA 3.0"
  },
  "node/1423985718": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/View_of_Tokugawa_Art_Museum_%281%29%2C_Tokugawa-cho_Higashi_Ward_Nagoya_2021.jpg/960px-View_of_Tokugawa_Art_Museum_%281%29%2C_Tokugawa-cho_Higashi_Ward_Nagoya_2021.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/View_of_Tokugawa_Art_Museum_%281%29%2C_Tokugawa-cho_Higashi_Ward_Nagoya_2021.jpg/250px-View_of_Tokugawa_Art_Museum_%281%29%2C_Tokugawa-cho_Higashi_Ward_Nagoya_2021.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:View_of_Tokugawa_Art_Museum_(1),_Tokugawa-cho_Higashi_Ward_Nagoya_2021.jpg",
    "author": "Tomio344456",
    "license": "CC BY-SA 4.0"
  },
  "node/1423989216": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Kuwayama_Art_Museum_110118.jpg/960px-Kuwayama_Art_Museum_110118.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Kuwayama_Art_Museum_110118.jpg/250px-Kuwayama_Art_Museum_110118.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 477,
    "page": "https://commons.wikimedia.org/wiki/File:Kuwayama_Art_Museum_110118.jpg",
    "author": "Umako",
    "license": "CC0"
  },
  "node/1423992841": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Tahara_Municipal_Museum_-_Entrance2.jpg/960px-Tahara_Municipal_Museum_-_Entrance2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Tahara_Municipal_Museum_-_Entrance2.jpg/250px-Tahara_Municipal_Museum_-_Entrance2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tahara_Municipal_Museum_-_Entrance2.jpg",
    "author": "Yanajin33",
    "license": "CC BY-SA 3.0"
  },
  "node/1657287461": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Shibutoh_Cine_Tower.JPG/960px-Shibutoh_Cine_Tower.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Shibutoh_Cine_Tower.JPG/250px-Shibutoh_Cine_Tower.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:Shibutoh_Cine_Tower.JPG",
    "author": "Sasasasawnaunda",
    "license": "Public domain"
  },
  "node/1694095987": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/New_National_Theatre%2C_Tokyo_2010.jpg/960px-New_National_Theatre%2C_Tokyo_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/New_National_Theatre%2C_Tokyo_2010.jpg/250px-New_National_Theatre%2C_Tokyo_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 334,
    "page": "https://commons.wikimedia.org/wiki/File:New_National_Theatre,_Tokyo_2010.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "node/1733357504": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Meguro_Museum_of_Art%2C_Tokyo.JPG/960px-Meguro_Museum_of_Art%2C_Tokyo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Meguro_Museum_of_Art%2C_Tokyo.JPG/250px-Meguro_Museum_of_Art%2C_Tokyo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Meguro_Museum_of_Art,_Tokyo.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/1741077917": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Hino-C._FureaiHall.JPG/960px-Hino-C._FureaiHall.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Hino-C._FureaiHall.JPG/250px-Hino-C._FureaiHall.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hino-C._FureaiHall.JPG",
    "author": "Ftfvhbbce",
    "license": "CC BY-SA 3.0"
  },
  "node/1977718893": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Osu_Engeijo%2C_in_Naka%2C_Nagoya%2C_Aichi_%282016-04-23%29_01.jpg/960px-Osu_Engeijo%2C_in_Naka%2C_Nagoya%2C_Aichi_%282016-04-23%29_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Osu_Engeijo%2C_in_Naka%2C_Nagoya%2C_Aichi_%282016-04-23%29_01.jpg/250px-Osu_Engeijo%2C_in_Naka%2C_Nagoya%2C_Aichi_%282016-04-23%29_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Osu_Engeijo,_in_Naka,_Nagoya,_Aichi_(2016-04-23)_01.jpg",
    "author": "Lombroso",
    "license": "CC0"
  },
  "node/1998331328": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Tokyo_Soramachi_2012.JPG/960px-Tokyo_Soramachi_2012.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Tokyo_Soramachi_2012.JPG/250px-Tokyo_Soramachi_2012.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 450,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_Soramachi_2012.JPG",
    "author": "Kakidai",
    "license": "CC BY-SA 3.0"
  },
  "node/2004025297": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Tobu_Museum.jpg/960px-Tobu_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Tobu_Museum.jpg/250px-Tobu_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tobu_Museum.jpg",
    "author": "Lover of Romance",
    "license": "Public domain"
  },
  "node/2101334472": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Showa_no_kurashi_museum_ota_2014.jpg/960px-Showa_no_kurashi_museum_ota_2014.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Showa_no_kurashi_museum_ota_2014.jpg/250px-Showa_no_kurashi_museum_ota_2014.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 710,
    "page": "https://commons.wikimedia.org/wiki/File:Showa_no_kurashi_museum_ota_2014.jpg",
    "author": "Kentin",
    "license": "CC BY-SA 3.0"
  },
  "node/2143998214": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Yasuekinpakukogeikan003.jpg/960px-Yasuekinpakukogeikan003.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Yasuekinpakukogeikan003.jpg/250px-Yasuekinpakukogeikan003.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Yasuekinpakukogeikan003.jpg",
    "author": "金沢市",
    "license": "CC BY 2.1 jp"
  },
  "node/2143998216": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Tokudashuseikinenkan002.jpg/960px-Tokudashuseikinenkan002.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Tokudashuseikinenkan002.jpg/250px-Tokudashuseikinenkan002.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Tokudashuseikinenkan002.jpg",
    "author": "金沢市",
    "license": "CC BY 2.1 jp"
  },
  "node/2143998236": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/131109_Kanazawa_Yuwaku_Yumeji-kan_Museum_Kanazawa_Ishikawa_pref_Japan02s3.jpg/960px-131109_Kanazawa_Yuwaku_Yumeji-kan_Museum_Kanazawa_Ishikawa_pref_Japan02s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/131109_Kanazawa_Yuwaku_Yumeji-kan_Museum_Kanazawa_Ishikawa_pref_Japan02s3.jpg/250px-131109_Kanazawa_Yuwaku_Yumeji-kan_Museum_Kanazawa_Ishikawa_pref_Japan02s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:131109_Kanazawa_Yuwaku_Yumeji-kan_Museum_Kanazawa_Ishikawa_pref_Japan02s3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/2143998238": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/131109_Kanazawa_Yuwaku_Edomura_Kanazawa_Ishikawa_pref_Japan08bs9.jpg/960px-131109_Kanazawa_Yuwaku_Edomura_Kanazawa_Ishikawa_pref_Japan08bs9.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/131109_Kanazawa_Yuwaku_Edomura_Kanazawa_Ishikawa_pref_Japan08bs9.jpg/250px-131109_Kanazawa_Yuwaku_Edomura_Kanazawa_Ishikawa_pref_Japan08bs9.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:131109_Kanazawa_Yuwaku_Edomura_Kanazawa_Ishikawa_pref_Japan08bs9.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/2143998240": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/Kanazawanogakumuseum003.jpg/960px-Kanazawanogakumuseum003.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/Kanazawanogakumuseum003.jpg/250px-Kanazawanogakumuseum003.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Kanazawanogakumuseum003.jpg",
    "author": "金沢市",
    "license": "CC BY 2.1 jp"
  },
  "node/2143998242": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/%E9%88%B4%E6%9C%A8%E5%A4%A7%E6%8B%99%E9%A4%A8001.jpg/960px-%E9%88%B4%E6%9C%A8%E5%A4%A7%E6%8B%99%E9%A4%A8001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/%E9%88%B4%E6%9C%A8%E5%A4%A7%E6%8B%99%E9%A4%A8001.jpg/250px-%E9%88%B4%E6%9C%A8%E5%A4%A7%E6%8B%99%E9%A4%A8001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:%E9%88%B4%E6%9C%A8%E5%A4%A7%E6%8B%99%E9%A4%A8001.jpg",
    "author": "金沢市",
    "license": "CC BY 2.1 jp"
  },
  "node/2179766912": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Hayashi_fumiko_memorial_hall_shinjuku.JPG/960px-Hayashi_fumiko_memorial_hall_shinjuku.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Hayashi_fumiko_memorial_hall_shinjuku.JPG/250px-Hayashi_fumiko_memorial_hall_shinjuku.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:Hayashi_fumiko_memorial_hall_shinjuku.JPG",
    "author": "Kamemaru2000",
    "license": "CC BY-SA 3.0"
  },
  "node/2185597639": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Theatre_Cinq%2C_Fukui%2C_Japan.JPG/960px-Theatre_Cinq%2C_Fukui%2C_Japan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Theatre_Cinq%2C_Fukui%2C_Japan.JPG/250px-Theatre_Cinq%2C_Fukui%2C_Japan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Theatre_Cinq,_Fukui,_Japan.JPG",
    "author": "Yasuhiro Kojima",
    "license": "CC BY-SA 4.0"
  },
  "node/2253958411": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/8/8b/Hara_Model_Railway_Museum_entrance_20120711.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Hara_Model_Railway_Museum_entrance_20120711.jpg/250px-Hara_Model_Railway_Museum_entrance_20120711.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:Hara_Model_Railway_Museum_entrance_20120711.jpg",
    "author": "rtaimeshi",
    "license": "CC BY 2.1 jp"
  },
  "node/2288615204": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Museum_of_Kamei_Collection.jpg/960px-Museum_of_Kamei_Collection.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Museum_of_Kamei_Collection.jpg/250px-Museum_of_Kamei_Collection.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Museum_of_Kamei_Collection.jpg",
    "author": "Asenas10",
    "license": "CC BY 3.0"
  },
  "node/2422507432": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Shiroi_Koibito_Park_20260703o.jpg/960px-Shiroi_Koibito_Park_20260703o.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Shiroi_Koibito_Park_20260703o.jpg/250px-Shiroi_Koibito_Park_20260703o.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Shiroi_Koibito_Park_20260703o.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "node/2455666463": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Niitsu_Art_Museum_201905.jpg/960px-Niitsu_Art_Museum_201905.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/Niitsu_Art_Museum_201905.jpg/250px-Niitsu_Art_Museum_201905.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 398,
    "page": "https://commons.wikimedia.org/wiki/File:Niitsu_Art_Museum_201905.jpg",
    "author": "Agakambara",
    "license": "CC BY-SA 4.0"
  },
  "node/2457988864": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Mori_Ogai_Momorial_Museum_02.jpg/960px-Mori_Ogai_Momorial_Museum_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Mori_Ogai_Momorial_Museum_02.jpg/250px-Mori_Ogai_Momorial_Museum_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Mori_Ogai_Momorial_Museum_02.jpg",
    "author": "Higa4",
    "license": "CC0"
  },
  "node/250668618": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/0/06/Bridgestone_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Bridgestone_Museum.jpg/250px-Bridgestone_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 921,
    "page": "https://commons.wikimedia.org/wiki/File:Bridgestone_Museum.jpg",
    "author": "david.orban",
    "license": "CC BY 2.0"
  },
  "node/250668627": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Tokyo_Metropolitan_Museum_of_Photography_entrance_2011_January.jpg/960px-Tokyo_Metropolitan_Museum_of_Photography_entrance_2011_January.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Tokyo_Metropolitan_Museum_of_Photography_entrance_2011_January.jpg/250px-Tokyo_Metropolitan_Museum_of_Photography_entrance_2011_January.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 471,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_Metropolitan_Museum_of_Photography_entrance_2011_January.jpg",
    "author": "Morio",
    "license": "CC BY-SA 3.0"
  },
  "node/2512414734": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Yamatane_Museum_of_Art_-_Tokyo%2C_Japan_-_DSC05555.jpg/960px-Yamatane_Museum_of_Art_-_Tokyo%2C_Japan_-_DSC05555.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/78/Yamatane_Museum_of_Art_-_Tokyo%2C_Japan_-_DSC05555.jpg/250px-Yamatane_Museum_of_Art_-_Tokyo%2C_Japan_-_DSC05555.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 740,
    "page": "https://commons.wikimedia.org/wiki/File:Yamatane_Museum_of_Art_-_Tokyo,_Japan_-_DSC05555.jpg",
    "author": "Daderot",
    "license": "CC0"
  },
  "node/2518633977": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/5/56/Niigata_Prefectural_Museum_of_History.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Niigata_Prefectural_Museum_of_History.jpg/250px-Niigata_Prefectural_Museum_of_History.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Niigata_Prefectural_Museum_of_History.jpg",
    "author": "Timesquare",
    "license": "CC BY-SA 3.0"
  },
  "node/2559699879": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Tono_municipal_museum02s3200.jpg/960px-Tono_municipal_museum02s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Tono_municipal_museum02s3200.jpg/250px-Tono_municipal_museum02s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Tono_municipal_museum02s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/268432286": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Tokushima_Prefectural_Torii_Ryuzo_Memorial_Museum.JPG/960px-Tokushima_Prefectural_Torii_Ryuzo_Memorial_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Tokushima_Prefectural_Torii_Ryuzo_Memorial_Museum.JPG/250px-Tokushima_Prefectural_Torii_Ryuzo_Memorial_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tokushima_Prefectural_Torii_Ryuzo_Memorial_Museum.JPG",
    "author": "TKR85",
    "license": "CC BY-SA 3.0"
  },
  "node/2706119458": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Wild_Cat_House_-_%E5%AE%AE%E6%B2%A2%E8%B3%A2%E6%B2%BB%E8%A8%98%E5%BF%B5%E9%A4%A8%E3%81%AE%E3%83%AC%E3%82%B9%E3%83%88%E3%83%A9%E3%83%B3%E5%B1%B1%E7%8C%AB%E8%BB%92_-_panoramio.jpg/960px-Wild_Cat_House_-_%E5%AE%AE%E6%B2%A2%E8%B3%A2%E6%B2%BB%E8%A8%98%E5%BF%B5%E9%A4%A8%E3%81%AE%E3%83%AC%E3%82%B9%E3%83%88%E3%83%A9%E3%83%B3%E5%B1%B1%E7%8C%AB%E8%BB%92_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/Wild_Cat_House_-_%E5%AE%AE%E6%B2%A2%E8%B3%A2%E6%B2%BB%E8%A8%98%E5%BF%B5%E9%A4%A8%E3%81%AE%E3%83%AC%E3%82%B9%E3%83%88%E3%83%A9%E3%83%B3%E5%B1%B1%E7%8C%AB%E8%BB%92_-_panoramio.jpg/250px-Wild_Cat_House_-_%E5%AE%AE%E6%B2%A2%E8%B3%A2%E6%B2%BB%E8%A8%98%E5%BF%B5%E9%A4%A8%E3%81%AE%E3%83%AC%E3%82%B9%E3%83%88%E3%83%A9%E3%83%B3%E5%B1%B1%E7%8C%AB%E8%BB%92_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Wild_Cat_House_-_%E5%AE%AE%E6%B2%A2%E8%B3%A2%E6%B2%BB%E8%A8%98%E5%BF%B5%E9%A4%A8%E3%81%AE%E3%83%AC%E3%82%B9%E3%83%88%E3%83%A9%E3%83%B3%E5%B1%B1%E7%8C%AB%E8%BB%92_-_panoramio.jpg",
    "author": "M.Hiraga",
    "license": "CC BY 3.0"
  },
  "node/3161505912": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/RZ_109_CINEMAS_Nagoya_2019-09.jpg/960px-RZ_109_CINEMAS_Nagoya_2019-09.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/RZ_109_CINEMAS_Nagoya_2019-09.jpg/250px-RZ_109_CINEMAS_Nagoya_2019-09.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:RZ_109_CINEMAS_Nagoya_2019-09.jpg",
    "author": "Razgrad",
    "license": "CC BY-SA 4.0"
  },
  "node/3164340661": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6d/Tokyo_station_gallery.jpg/960px-Tokyo_station_gallery.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6d/Tokyo_station_gallery.jpg/250px-Tokyo_station_gallery.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_station_gallery.jpg",
    "author": "Briefs4reskin",
    "license": "CC BY-SA 4.0"
  },
  "node/318411516": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/140913_Aomori_Museum_of_Art_Japan02bs3.jpg/960px-140913_Aomori_Museum_of_Art_Japan02bs3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/140913_Aomori_Museum_of_Art_Japan02bs3.jpg/250px-140913_Aomori_Museum_of_Art_Japan02bs3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:140913_Aomori_Museum_of_Art_Japan02bs3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/3184957211": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/RZ_Midland_Square_Cinema_2019-08_B.jpg/960px-RZ_Midland_Square_Cinema_2019-08_B.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/RZ_Midland_Square_Cinema_2019-08_B.jpg/250px-RZ_Midland_Square_Cinema_2019-08_B.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:RZ_Midland_Square_Cinema_2019-08_B.jpg",
    "author": "Razgrad",
    "license": "CC BY-SA 4.0"
  },
  "node/3623054195": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/TOHO_Cinemas_Shinjuku_2018.jpg/960px-TOHO_Cinemas_Shinjuku_2018.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/TOHO_Cinemas_Shinjuku_2018.jpg/250px-TOHO_Cinemas_Shinjuku_2018.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:TOHO_Cinemas_Shinjuku_2018.jpg",
    "author": "Wpcpey",
    "license": "CC BY-SA 4.0"
  },
  "node/3787581677": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/c/c6/Kashihara_childHallofScience.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Kashihara_childHallofScience.jpg/250px-Kashihara_childHallofScience.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kashihara_childHallofScience.jpg",
    "author": "Wikimedia Commons",
    "license": "CC BY-SA 3.0"
  },
  "node/3992929637": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Buaiso_stone_pavement.jpg/960px-Buaiso_stone_pavement.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a6/Buaiso_stone_pavement.jpg/250px-Buaiso_stone_pavement.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Buaiso_stone_pavement.jpg",
    "author": "photo: Qurren ( talk ) Taken with Canon IXY 430F (Digital I…",
    "license": "CC BY-SA 3.0"
  },
  "node/4150294419": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Hachioji_Yume_Art_Museum.JPG/960px-Hachioji_Yume_Art_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Hachioji_Yume_Art_Museum.JPG/250px-Hachioji_Yume_Art_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hachioji_Yume_Art_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/416517262": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/The_Middle_Eastern_Culture_Center_in_Japan.JPG/960px-The_Middle_Eastern_Culture_Center_in_Japan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/The_Middle_Eastern_Culture_Center_in_Japan.JPG/250px-The_Middle_Eastern_Culture_Center_in_Japan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 398,
    "page": "https://commons.wikimedia.org/wiki/File:The_Middle_Eastern_Culture_Center_in_Japan.JPG",
    "author": "Nyao148",
    "license": "CC BY-SA 3.0"
  },
  "node/4191897333": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Ibaraki_Ceramic_Art_Museum.JPG/960px-Ibaraki_Ceramic_Art_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/Ibaraki_Ceramic_Art_Museum.JPG/250px-Ibaraki_Ceramic_Art_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Ibaraki_Ceramic_Art_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/423793540": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/Fukushima_Museum_2022.jpg/960px-Fukushima_Museum_2022.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/Fukushima_Museum_2022.jpg/250px-Fukushima_Museum_2022.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Fukushima_Museum_2022.jpg",
    "author": "Miyuki Meinaka",
    "license": "CC BY-SA 4.0"
  },
  "node/4270881089": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Ichiyo_Memorial_Museum.JPG/960px-Ichiyo_Memorial_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Ichiyo_Memorial_Museum.JPG/250px-Ichiyo_Memorial_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Ichiyo_Memorial_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/4395595785": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Lake_Shirakaba38s5s3200.jpg/960px-Lake_Shirakaba38s5s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Lake_Shirakaba38s5s3200.jpg/250px-Lake_Shirakaba38s5s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Lake_Shirakaba38s5s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/4395630983": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/130607_Kitazawa_Museum_of_Art_Suwa_Japan01n.jpg/960px-130607_Kitazawa_Museum_of_Art_Suwa_Japan01n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/130607_Kitazawa_Museum_of_Art_Suwa_Japan01n.jpg/250px-130607_Kitazawa_Museum_of_Art_Suwa_Japan01n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:130607_Kitazawa_Museum_of_Art_Suwa_Japan01n.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/4395640418": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/130607_Suwa_City_Museum_of_Art_Suwa_Japan01s3.jpg/960px-130607_Suwa_City_Museum_of_Art_Suwa_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/130607_Suwa_City_Museum_of_Art_Suwa_Japan01s3.jpg/250px-130607_Suwa_City_Museum_of_Art_Suwa_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:130607_Suwa_City_Museum_of_Art_Suwa_Japan01s3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/4434157542": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/07/%E7%AE%B1%E6%A0%B9%E9%A7%85%E4%BC%9D%E3%83%9F%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%A0_2015_%2824190623542%29.jpg/960px-%E7%AE%B1%E6%A0%B9%E9%A7%85%E4%BC%9D%E3%83%9F%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%A0_2015_%2824190623542%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/07/%E7%AE%B1%E6%A0%B9%E9%A7%85%E4%BC%9D%E3%83%9F%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%A0_2015_%2824190623542%29.jpg/250px-%E7%AE%B1%E6%A0%B9%E9%A7%85%E4%BC%9D%E3%83%9F%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%A0_2015_%2824190623542%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E7%AE%B1%E6%A0%B9%E9%A7%85%E4%BC%9D%E3%83%9F%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%A0_2015_(24190623542).jpg",
    "author": "k n",
    "license": "CC BY-SA 2.0"
  },
  "node/4568671983": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Entrance_of_the_Akita_Senshu_Museum_of_Art.jpg/960px-Entrance_of_the_Akita_Senshu_Museum_of_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Entrance_of_the_Akita_Senshu_Museum_of_Art.jpg/250px-Entrance_of_the_Akita_Senshu_Museum_of_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Entrance_of_the_Akita_Senshu_Museum_of_Art.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "node/4571243203": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Fossa_Magna_Museum.JPG/960px-Fossa_Magna_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Fossa_Magna_Museum.JPG/250px-Fossa_Magna_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Fossa_Magna_Museum.JPG",
    "author": "Triglav",
    "license": "CC BY-SA 3.0"
  },
  "node/462263857": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Outside_of_Seikan_Tunnel_Museum.jpg/960px-Outside_of_Seikan_Tunnel_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Outside_of_Seikan_Tunnel_Museum.jpg/250px-Outside_of_Seikan_Tunnel_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Outside_of_Seikan_Tunnel_Museum.jpg",
    "author": "Kzaral",
    "license": "CC BY 2.0"
  },
  "node/4801790922": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/RZ_MOVIX_Kyoto_2020-03_%281%29.jpg/960px-RZ_MOVIX_Kyoto_2020-03_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/RZ_MOVIX_Kyoto_2020-03_%281%29.jpg/250px-RZ_MOVIX_Kyoto_2020-03_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:RZ_MOVIX_Kyoto_2020-03_(1).jpg",
    "author": "Razgrad",
    "license": "CC BY-SA 4.0"
  },
  "node/4828423125": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Naha_Shuri_Castle51s3s4200.jpg/960px-Naha_Shuri_Castle51s3s4200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Naha_Shuri_Castle51s3s4200.jpg/250px-Naha_Shuri_Castle51s3s4200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Naha_Shuri_Castle51s3s4200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/4920617728": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/140923_Osaka_Museum_of_History_Osaka_Japan02s3.jpg/960px-140923_Osaka_Museum_of_History_Osaka_Japan02s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/140923_Osaka_Museum_of_History_Osaka_Japan02s3.jpg/250px-140923_Osaka_Museum_of_History_Osaka_Japan02s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 963,
    "page": "https://commons.wikimedia.org/wiki/File:140923_Osaka_Museum_of_History_Osaka_Japan02s3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/4975003383": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Shirane_Memorial_Museum1.JPG/960px-Shirane_Memorial_Museum1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Shirane_Memorial_Museum1.JPG/250px-Shirane_Memorial_Museum1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 466,
    "page": "https://commons.wikimedia.org/wiki/File:Shirane_Memorial_Museum1.JPG",
    "author": "江戸村のとくぞう (Edomura no Tokuzo)",
    "license": "CC BY-SA 4.0"
  },
  "node/4999245941": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Hinode_seiundo.jpg/960px-Hinode_seiundo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Hinode_seiundo.jpg/250px-Hinode_seiundo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hinode_seiundo.jpg",
    "author": "n-matu",
    "license": "Public domain"
  },
  "node/5023840921": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/RZ_Kyoto_Cinema_2019-07_%281%29.jpg/960px-RZ_Kyoto_Cinema_2019-07_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/RZ_Kyoto_Cinema_2019-07_%281%29.jpg/250px-RZ_Kyoto_Cinema_2019-07_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:RZ_Kyoto_Cinema_2019-07_(1).jpg",
    "author": "Razgrad",
    "license": "CC BY-SA 4.0"
  },
  "node/5182750902": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Hakone5.jpg/960px-Hakone5.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/91/Hakone5.jpg/250px-Hakone5.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hakone5.jpg",
    "author": "leon&mae",
    "license": "CC BY 2.0"
  },
  "node/5210382419": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/260719_Traditional_Handicrafts_Village_Yunokuni_no_Mori_Komatsu_Ishikawa_pref_Japan25s3.jpg/960px-260719_Traditional_Handicrafts_Village_Yunokuni_no_Mori_Komatsu_Ishikawa_pref_Japan25s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/260719_Traditional_Handicrafts_Village_Yunokuni_no_Mori_Komatsu_Ishikawa_pref_Japan25s3.jpg/250px-260719_Traditional_Handicrafts_Village_Yunokuni_no_Mori_Komatsu_Ishikawa_pref_Japan25s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:260719_Traditional_Handicrafts_Village_Yunokuni_no_Mori_Komatsu_Ishikawa_pref_Japan25s3.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "node/5264951969": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Fukuoka_City_Science_Museum_20171103-3.jpg/960px-Fukuoka_City_Science_Museum_20171103-3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Fukuoka_City_Science_Museum_20171103-3.jpg/250px-Fukuoka_City_Science_Museum_20171103-3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Fukuoka_City_Science_Museum_20171103-3.jpg",
    "author": "そらみみ",
    "license": "CC BY-SA 4.0"
  },
  "node/5407448918": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/150922_Chihiro_Art_Museum_Azumino_Japan01s3.jpg/960px-150922_Chihiro_Art_Museum_Azumino_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/150922_Chihiro_Art_Museum_Azumino_Japan01s3.jpg/250px-150922_Chihiro_Art_Museum_Azumino_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:150922_Chihiro_Art_Museum_Azumino_Japan01s3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/5499222850": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Kobe_Yukari_Art_Museum02s3264.jpg/960px-Kobe_Yukari_Art_Museum02s3264.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Kobe_Yukari_Art_Museum02s3264.jpg/250px-Kobe_Yukari_Art_Museum02s3264.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Kobe_Yukari_Art_Museum02s3264.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/5654851226": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E6%97%AD%E5%B7%9D%E7%BE%8E%E8%A1%93%E9%A4%A8.JPG/960px-%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E6%97%AD%E5%B7%9D%E7%BE%8E%E8%A1%93%E9%A4%A8.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E6%97%AD%E5%B7%9D%E7%BE%8E%E8%A1%93%E9%A4%A8.JPG/250px-%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E6%97%AD%E5%B7%9D%E7%BE%8E%E8%A1%93%E9%A4%A8.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E6%97%AD%E5%B7%9D%E7%BE%8E%E8%A1%93%E9%A4%A8.JPG",
    "author": "Wikimedia Commons",
    "license": "CC BY-SA 3.0"
  },
  "node/5895967100": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Shinjuku_piccadilly_2009.JPG/960px-Shinjuku_piccadilly_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Shinjuku_piccadilly_2009.JPG/250px-Shinjuku_piccadilly_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 975,
    "page": "https://commons.wikimedia.org/wiki/File:Shinjuku_piccadilly_2009.JPG",
    "author": "Kamemaru2000",
    "license": "CC BY-SA 3.0"
  },
  "node/5911509487": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Kyu_Yasuda_teien3.jpg/960px-Kyu_Yasuda_teien3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Kyu_Yasuda_teien3.jpg/250px-Kyu_Yasuda_teien3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 432,
    "page": "https://commons.wikimedia.org/wiki/File:Kyu_Yasuda_teien3.jpg",
    "author": "江戸村のとくぞう",
    "license": "CC BY-SA 4.0"
  },
  "node/602895164": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Himeyuri_Peace_Museum02n3104.jpg/960px-Himeyuri_Peace_Museum02n3104.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Himeyuri_Peace_Museum02n3104.jpg/250px-Himeyuri_Peace_Museum02n3104.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Himeyuri_Peace_Museum02n3104.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/611661255": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Marunouchi%2C_Matsuyama%2C_Ehime_Prefecture_790-0008%2C_Japan_-_panoramio_%2880%29.jpg/960px-Marunouchi%2C_Matsuyama%2C_Ehime_Prefecture_790-0008%2C_Japan_-_panoramio_%2880%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Marunouchi%2C_Matsuyama%2C_Ehime_Prefecture_790-0008%2C_Japan_-_panoramio_%2880%29.jpg/250px-Marunouchi%2C_Matsuyama%2C_Ehime_Prefecture_790-0008%2C_Japan_-_panoramio_%2880%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Marunouchi,_Matsuyama,_Ehime_Prefecture_790-0008,_Japan_-_panoramio_(80).jpg",
    "author": "Masoud Akbari",
    "license": "CC BY-SA 3.0"
  },
  "node/6272164191": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Former_Meirin_Primary_School_Round-shaped_Building.jpg/960px-Former_Meirin_Primary_School_Round-shaped_Building.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Former_Meirin_Primary_School_Round-shaped_Building.jpg/250px-Former_Meirin_Primary_School_Round-shaped_Building.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Former_Meirin_Primary_School_Round-shaped_Building.jpg",
    "author": "mstk east",
    "license": "CC BY 2.0"
  },
  "node/6403847583": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Nihon_Building_Kobe02n4272.jpg/960px-Nihon_Building_Kobe02n4272.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/da/Nihon_Building_Kobe02n4272.jpg/250px-Nihon_Building_Kobe02n4272.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Nihon_Building_Kobe02n4272.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/6778941189": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/BB_Plaza_Museum01s5s3200.jpg/960px-BB_Plaza_Museum01s5s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/BB_Plaza_Museum01s5s3200.jpg/250px-BB_Plaza_Museum01s5s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:BB_Plaza_Museum01s5s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/6900192226": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/TOHO_CINEMAS_CHANTER.JPG/960px-TOHO_CINEMAS_CHANTER.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/TOHO_CINEMAS_CHANTER.JPG/250px-TOHO_CINEMAS_CHANTER.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:TOHO_CINEMAS_CHANTER.JPG",
    "author": "Sasasasawnaunda",
    "license": "Public domain"
  },
  "node/7125341600": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Japan_Olympic_Museum.jpg/960px-Japan_Olympic_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Japan_Olympic_Museum.jpg/250px-Japan_Olympic_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:Japan_Olympic_Museum.jpg",
    "author": "Syced",
    "license": "CC0"
  },
  "node/7173334485": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Oita_Fragrance_Museum.jpg/960px-Oita_Fragrance_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Oita_Fragrance_Museum.jpg/250px-Oita_Fragrance_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Oita_Fragrance_Museum.jpg",
    "author": "妖精書士",
    "license": "CC0"
  },
  "node/7184268077": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/%E4%B8%89%E5%B2%B8%E5%A5%BD%E5%A4%AA%E9%83%8E.JPG/960px-%E4%B8%89%E5%B2%B8%E5%A5%BD%E5%A4%AA%E9%83%8E.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/%E4%B8%89%E5%B2%B8%E5%A5%BD%E5%A4%AA%E9%83%8E.JPG/250px-%E4%B8%89%E5%B2%B8%E5%A5%BD%E5%A4%AA%E9%83%8E.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E4%B8%89%E5%B2%B8%E5%A5%BD%E5%A4%AA%E9%83%8E.JPG",
    "author": "ダブルで",
    "license": "Public domain"
  },
  "node/7228983486": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Hotaruika_Museum%2C_Toyama%2C_Japan.jpg/960px-Hotaruika_Museum%2C_Toyama%2C_Japan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/Hotaruika_Museum%2C_Toyama%2C_Japan.jpg/250px-Hotaruika_Museum%2C_Toyama%2C_Japan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hotaruika_Museum,_Toyama,_Japan.jpg",
    "author": "tail_furry",
    "license": "CC BY-SA 3.0"
  },
  "node/7440092842": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Tokyo_Ginza_Cineswitch_2014.JPG/960px-Tokyo_Ginza_Cineswitch_2014.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Tokyo_Ginza_Cineswitch_2014.JPG/250px-Tokyo_Ginza_Cineswitch_2014.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_Ginza_Cineswitch_2014.JPG",
    "author": "Razgrad",
    "license": "CC BY-SA 4.0"
  },
  "node/7624355814": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Kankaku-Museum_101218.jpg/960px-Kankaku-Museum_101218.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Kankaku-Museum_101218.jpg/250px-Kankaku-Museum_101218.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kankaku-Museum_101218.jpg",
    "author": "Yauchi",
    "license": "Public domain"
  },
  "node/7656534189": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Sumida_Heritage_Museum.JPG/960px-Sumida_Heritage_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6e/Sumida_Heritage_Museum.JPG/250px-Sumida_Heritage_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Sumida_Heritage_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "node/7791143085": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Sendaishi_Tenmondai_2008-07-01a.jpg/960px-Sendaishi_Tenmondai_2008-07-01a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Sendaishi_Tenmondai_2008-07-01a.jpg/250px-Sendaishi_Tenmondai_2008-07-01a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 338,
    "page": "https://commons.wikimedia.org/wiki/File:Sendaishi_Tenmondai_2008-07-01a.jpg",
    "author": "Kinori",
    "license": "Public domain"
  },
  "node/794415286": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Junichi_Watanabe_Bungakukan01bs5s3200.jpg/960px-Junichi_Watanabe_Bungakukan01bs5s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7c/Junichi_Watanabe_Bungakukan01bs5s3200.jpg/250px-Junichi_Watanabe_Bungakukan01bs5s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Junichi_Watanabe_Bungakukan01bs5s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "node/8728523663": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Kadokawa_Culture_Museum_at_Tokorozawa_Sakura_Town_%2850608208297%29.jpg/960px-Kadokawa_Culture_Museum_at_Tokorozawa_Sakura_Town_%2850608208297%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/50/Kadokawa_Culture_Museum_at_Tokorozawa_Sakura_Town_%2850608208297%29.jpg/250px-Kadokawa_Culture_Museum_at_Tokorozawa_Sakura_Town_%2850608208297%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Kadokawa_Culture_Museum_at_Tokorozawa_Sakura_Town_(50608208297).jpg",
    "author": "Photo credit: Scott Kouchi",
    "license": "CC BY 2.0"
  },
  "node/9127963872": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Joetsu_Aquarium_Umigatari.jpg/960px-Joetsu_Aquarium_Umigatari.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Joetsu_Aquarium_Umigatari.jpg/250px-Joetsu_Aquarium_Umigatari.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Joetsu_Aquarium_Umigatari.jpg",
    "author": "Rebirth10",
    "license": "CC BY-SA 4.0"
  },
  "node/9659210025": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Yokohama_Gate_Tower_-_Planetaria_Yokohama_05b.jpg/960px-Yokohama_Gate_Tower_-_Planetaria_Yokohama_05b.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Yokohama_Gate_Tower_-_Planetaria_Yokohama_05b.jpg/250px-Yokohama_Gate_Tower_-_Planetaria_Yokohama_05b.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Yokohama_Gate_Tower_-_Planetaria_Yokohama_05b.jpg",
    "author": "NEO-NEED",
    "license": "CC BY-SA 4.0"
  },
  "node/988763541": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Showa_kan.jpg/960px-Showa_kan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Showa_kan.jpg/250px-Showa_kan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 704,
    "page": "https://commons.wikimedia.org/wiki/File:Showa_kan.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "relation/10341225": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Seibuen_Amusement_Park_%2811152952796%29.jpg/960px-Seibuen_Amusement_Park_%2811152952796%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Seibuen_Amusement_Park_%2811152952796%29.jpg/250px-Seibuen_Amusement_Park_%2811152952796%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Seibuen_Amusement_Park_(11152952796).jpg",
    "author": "Tomohiro Ohtake from Kawasaki, Japan",
    "license": "CC BY 2.0"
  },
  "relation/10737865": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Akita_Furusato-mura%2C_Wonder_Castle_3.jpg/960px-Akita_Furusato-mura%2C_Wonder_Castle_3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Akita_Furusato-mura%2C_Wonder_Castle_3.jpg/250px-Akita_Furusato-mura%2C_Wonder_Castle_3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Akita_Furusato-mura,_Wonder_Castle_3.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "relation/11685246": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Kyoto_City_zoo%2C_East_Entrace._%E4%BA%AC%E9%83%BD%E5%B8%82%E5%8B%95%E7%89%A9%E5%9C%92%EF%BC%9A%E6%9D%B1%E5%87%BA%E5%85%A5%E5%8F%A3.JPG/960px-Kyoto_City_zoo%2C_East_Entrace._%E4%BA%AC%E9%83%BD%E5%B8%82%E5%8B%95%E7%89%A9%E5%9C%92%EF%BC%9A%E6%9D%B1%E5%87%BA%E5%85%A5%E5%8F%A3.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Kyoto_City_zoo%2C_East_Entrace._%E4%BA%AC%E9%83%BD%E5%B8%82%E5%8B%95%E7%89%A9%E5%9C%92%EF%BC%9A%E6%9D%B1%E5%87%BA%E5%85%A5%E5%8F%A3.JPG/250px-Kyoto_City_zoo%2C_East_Entrace._%E4%BA%AC%E9%83%BD%E5%B8%82%E5%8B%95%E7%89%A9%E5%9C%92%EF%BC%9A%E6%9D%B1%E5%87%BA%E5%85%A5%E5%8F%A3.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Kyoto_City_zoo,_East_Entrace._%E4%BA%AC%E9%83%BD%E5%B8%82%E5%8B%95%E7%89%A9%E5%9C%92%EF%BC%9A%E6%9D%B1%E5%87%BA%E5%85%A5%E5%8F%A3.JPG",
    "author": "Kamigata0",
    "license": "CC BY-SA 4.0"
  },
  "relation/11791898": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Keisei_Rose_Garden1.jpg/960px-Keisei_Rose_Garden1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Keisei_Rose_Garden1.jpg/250px-Keisei_Rose_Garden1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Keisei_Rose_Garden1.jpg",
    "author": "TANAKA Juuyoh (田中十洋) さん https://www.flickr.com/photos/tanak…",
    "license": "CC BY 2.0"
  },
  "relation/11901458": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Kyusyu_Historical_Museum.JPG/960px-Kyusyu_Historical_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/Kyusyu_Historical_Museum.JPG/250px-Kyusyu_Historical_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kyusyu_Historical_Museum.JPG",
    "author": "厄無し / Yakunashi",
    "license": "CC BY-SA 3.0"
  },
  "relation/11953514": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Ishikawa_Prefectural_Museum_of_Art.JPG/960px-Ishikawa_Prefectural_Museum_of_Art.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Ishikawa_Prefectural_Museum_of_Art.JPG/250px-Ishikawa_Prefectural_Museum_of_Art.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Ishikawa_Prefectural_Museum_of_Art.JPG",
    "author": "ほぶ",
    "license": "Public domain"
  },
  "relation/12077221": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Museum_of_Contemporary_Art_Tokyo_2009.jpg/960px-Museum_of_Contemporary_Art_Tokyo_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/77/Museum_of_Contemporary_Art_Tokyo_2009.jpg/250px-Museum_of_Contemporary_Art_Tokyo_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 551,
    "page": "https://commons.wikimedia.org/wiki/File:Museum_of_Contemporary_Art_Tokyo_2009.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "relation/12247441": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Hiratsuka_MOA.JPG/960px-Hiratsuka_MOA.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9e/Hiratsuka_MOA.JPG/250px-Hiratsuka_MOA.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hiratsuka_MOA.JPG",
    "author": "Dddeco",
    "license": "CC BY 2.5"
  },
  "relation/14988554": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Fukuoka_art_museum.JPG/960px-Fukuoka_art_museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Fukuoka_art_museum.JPG/250px-Fukuoka_art_museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Fukuoka_art_museum.JPG",
    "author": "Masgatotkaca",
    "license": "CC BY-SA 3.0"
  },
  "relation/15752395": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/Kyoto_Railway_Museum%2C_enkei.jpg/960px-Kyoto_Railway_Museum%2C_enkei.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/Kyoto_Railway_Museum%2C_enkei.jpg/250px-Kyoto_Railway_Museum%2C_enkei.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Kyoto_Railway_Museum,_enkei.jpg",
    "author": "Saigen Jiro",
    "license": "CC0"
  },
  "relation/16171563": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Nagashima_spa_land_skyview.jpg/960px-Nagashima_spa_land_skyview.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Nagashima_spa_land_skyview.jpg/250px-Nagashima_spa_land_skyview.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 429,
    "page": "https://commons.wikimedia.org/wiki/File:Nagashima_spa_land_skyview.jpg",
    "author": "Hideyuki KAMON from Takarazuka / 宝塚市, Hyogo / 兵庫県, Japan / …",
    "license": "CC BY-SA 2.0"
  },
  "relation/16714629": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Tokyo_Port_Wild_Bird_Park_06.jpg/960px-Tokyo_Port_Wild_Bird_Park_06.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/89/Tokyo_Port_Wild_Bird_Park_06.jpg/250px-Tokyo_Port_Wild_Bird_Park_06.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_Port_Wild_Bird_Park_06.jpg",
    "author": "resource70",
    "license": "CC BY 3.0"
  },
  "relation/19100633": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/Nagoya_Castle%28Larger%29.jpg/960px-Nagoya_Castle%28Larger%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/Nagoya_Castle%28Larger%29.jpg/250px-Nagoya_Castle%28Larger%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Nagoya_Castle(Larger).jpg",
    "author": "Base64",
    "license": "CC BY-SA 3.0"
  },
  "relation/20187038": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Kobe_Ciy_Science_Museum.jpg/960px-Kobe_Ciy_Science_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/Kobe_Ciy_Science_Museum.jpg/250px-Kobe_Ciy_Science_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 443,
    "page": "https://commons.wikimedia.org/wiki/File:Kobe_Ciy_Science_Museum.jpg",
    "author": "KishujiRapid",
    "license": "CC BY-SA 4.0"
  },
  "relation/20434696": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Jindai_Plants_Park_2.jpg/960px-Jindai_Plants_Park_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2b/Jindai_Plants_Park_2.jpg/250px-Jindai_Plants_Park_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Jindai_Plants_Park_2.jpg",
    "author": "ITA-ATU",
    "license": "CC BY-SA 3.0"
  },
  "relation/2797943": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Showa_Commemorative_National_Government_Park_1.JPG/960px-Showa_Commemorative_National_Government_Park_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/de/Showa_Commemorative_National_Government_Park_1.JPG/250px-Showa_Commemorative_National_Government_Park_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Showa_Commemorative_National_Government_Park_1.JPG",
    "author": "Kakidai",
    "license": "CC BY-SA 4.0"
  },
  "relation/2979397": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Gunma_Museum_Of_Natural_History_and_Tomioka_Kabura_Bunka_Hall.jpg/960px-Gunma_Museum_Of_Natural_History_and_Tomioka_Kabura_Bunka_Hall.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Gunma_Museum_Of_Natural_History_and_Tomioka_Kabura_Bunka_Hall.jpg/250px-Gunma_Museum_Of_Natural_History_and_Tomioka_Kabura_Bunka_Hall.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Gunma_Museum_Of_Natural_History_and_Tomioka_Kabura_Bunka_Hall.jpg",
    "author": "photo: Qurren ( talk ) Taken with Canon IXY 10S (Digital IX…",
    "license": "CC BY-SA 3.0"
  },
  "relation/3105117": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/The_Iyeyasu_And_Mikawa_Bushi_Museum_2019-12_ac.jpg/960px-The_Iyeyasu_And_Mikawa_Bushi_Museum_2019-12_ac.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/The_Iyeyasu_And_Mikawa_Bushi_Museum_2019-12_ac.jpg/250px-The_Iyeyasu_And_Mikawa_Bushi_Museum_2019-12_ac.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:The_Iyeyasu_And_Mikawa_Bushi_Museum_2019-12_ac.jpg",
    "author": "Asturio Cantabrio",
    "license": "CC BY-SA 4.0"
  },
  "relation/3251534": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Himeji_city_zoo.jpg/960px-Himeji_city_zoo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Himeji_city_zoo.jpg/250px-Himeji_city_zoo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Himeji_city_zoo.jpg",
    "author": "KENPEI",
    "license": "CC BY-SA 3.0"
  },
  "relation/4064644": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Fukuoka_Science_Museum_20170203-2.jpg/960px-Fukuoka_Science_Museum_20170203-2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Fukuoka_Science_Museum_20170203-2.jpg/250px-Fukuoka_Science_Museum_20170203-2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Fukuoka_Science_Museum_20170203-2.jpg",
    "author": "そらみみ",
    "license": "CC BY-SA 4.0"
  },
  "relation/4205190": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/The_Otsuka_Museum_of_Art01s3200.jpg/960px-The_Otsuka_Museum_of_Art01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5c/The_Otsuka_Museum_of_Art01s3200.jpg/250px-The_Otsuka_Museum_of_Art01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:The_Otsuka_Museum_of_Art01s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "relation/4247312": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Tokyo_Tower_2023.jpg/960px-Tokyo_Tower_2023.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/58/Tokyo_Tower_2023.jpg/250px-Tokyo_Tower_2023.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_Tower_2023.jpg",
    "author": "Akonnchiroll",
    "license": "CC BY-SA 4.0"
  },
  "relation/7100484": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Nemophila_and_Ferris_Wheel_in_Hitachi_Seaside_Park.jpg/960px-Nemophila_and_Ferris_Wheel_in_Hitachi_Seaside_Park.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Nemophila_and_Ferris_Wheel_in_Hitachi_Seaside_Park.jpg/250px-Nemophila_and_Ferris_Wheel_in_Hitachi_Seaside_Park.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Nemophila_and_Ferris_Wheel_in_Hitachi_Seaside_Park.jpg",
    "author": "Miyuki Meinaka",
    "license": "CC BY-SA 4.0"
  },
  "relation/7524795": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Sendai_Umino-Mori_Aquarium.JPG/960px-Sendai_Umino-Mori_Aquarium.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e2/Sendai_Umino-Mori_Aquarium.JPG/250px-Sendai_Umino-Mori_Aquarium.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Sendai_Umino-Mori_Aquarium.JPG",
    "author": "広瀬川",
    "license": "CC BY-SA 4.0"
  },
  "relation/8098366": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Tonogayato1.jpg/960px-Tonogayato1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Tonogayato1.jpg/250px-Tonogayato1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tonogayato1.jpg",
    "author": "Irina Gelbukh",
    "license": "CC BY-SA 3.0"
  },
  "relation/8102292": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/20080804_LAGUNASIA.jpg/960px-20080804_LAGUNASIA.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/20080804_LAGUNASIA.jpg/250px-20080804_LAGUNASIA.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:20080804_LAGUNASIA.jpg",
    "author": "A301m089",
    "license": "Public domain"
  },
  "relation/9521566": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Hiroshima_Peace_Memorial_Museum_2008_01.JPG/960px-Hiroshima_Peace_Memorial_Museum_2008_01.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/31/Hiroshima_Peace_Memorial_Museum_2008_01.JPG/250px-Hiroshima_Peace_Memorial_Museum_2008_01.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hiroshima_Peace_Memorial_Museum_2008_01.JPG",
    "author": "Taisyo",
    "license": "CC BY-SA 3.0"
  },
  "way/100398402": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/National_Museum_of_Modern_Art_Kyoto_2010.jpg/960px-National_Museum_of_Modern_Art_Kyoto_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/National_Museum_of_Modern_Art_Kyoto_2010.jpg/250px-National_Museum_of_Modern_Art_Kyoto_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 512,
    "page": "https://commons.wikimedia.org/wiki/File:National_Museum_of_Modern_Art_Kyoto_2010.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/100470580": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Tochigi_prefectural_museum.jpg/960px-Tochigi_prefectural_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/15/Tochigi_prefectural_museum.jpg/250px-Tochigi_prefectural_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 388,
    "page": "https://commons.wikimedia.org/wiki/File:Tochigi_prefectural_museum.jpg",
    "author": "Fk at Japanese Wikipedia",
    "license": "CC BY 3.0"
  },
  "way/1012139510": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Genbudo_Museum_in_Genbudo_Park_Toyooka_Hyogo.JPG/960px-Genbudo_Museum_in_Genbudo_Park_Toyooka_Hyogo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Genbudo_Museum_in_Genbudo_Park_Toyooka_Hyogo.JPG/250px-Genbudo_Museum_in_Genbudo_Park_Toyooka_Hyogo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Genbudo_Museum_in_Genbudo_Park_Toyooka_Hyogo.JPG",
    "author": "hashi photo",
    "license": "CC BY-SA 3.0"
  },
  "way/102298936": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Ritsumeikan-Univ-Kinugasa-04.jpg/960px-Ritsumeikan-Univ-Kinugasa-04.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f3/Ritsumeikan-Univ-Kinugasa-04.jpg/250px-Ritsumeikan-Univ-Kinugasa-04.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Ritsumeikan-Univ-Kinugasa-04.jpg",
    "author": "J o",
    "license": "CC BY-SA 3.0"
  },
  "way/103425086": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/2018_National_Art_Center%2C_Tokyo_2.jpg/960px-2018_National_Art_Center%2C_Tokyo_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/2018_National_Art_Center%2C_Tokyo_2.jpg/250px-2018_National_Art_Center%2C_Tokyo_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 430,
    "page": "https://commons.wikimedia.org/wiki/File:2018_National_Art_Center,_Tokyo_2.jpg",
    "author": "Kakidai",
    "license": "CC BY-SA 4.0"
  },
  "way/104013354": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Okinawa_Prefectural_Museum_%26_Art_Museum02bss3200.jpg/960px-Okinawa_Prefectural_Museum_%26_Art_Museum02bss3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a0/Okinawa_Prefectural_Museum_%26_Art_Museum02bss3200.jpg/250px-Okinawa_Prefectural_Museum_%26_Art_Museum02bss3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Okinawa_Prefectural_Museum_%26_Art_Museum02bss3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/1047621837": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Joetsu_Municipal_Museum.JPG/960px-Joetsu_Municipal_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Joetsu_Municipal_Museum.JPG/250px-Joetsu_Municipal_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Joetsu_Municipal_Museum.JPG",
    "author": "Triglav",
    "license": "CC BY 2.5"
  },
  "way/1050545416": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/d/d2/%E5%8D%97%E7%B7%8F_2013122110350000.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/%E5%8D%97%E7%B7%8F_2013122110350000.jpg/250px-%E5%8D%97%E7%B7%8F_2013122110350000.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%8D%97%E7%B7%8F_2013122110350000.jpg",
    "author": "耕太郎",
    "license": "CC BY-SA 4.0"
  },
  "way/1054387277": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/c/c3/%E7%AE%B1%E6%A0%B9%E7%BE%8E%E8%A1%93%E9%A4%A8%E6%9C%AC%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/%E7%AE%B1%E6%A0%B9%E7%BE%8E%E8%A1%93%E9%A4%A8%E6%9C%AC%E9%A4%A8.jpg/250px-%E7%AE%B1%E6%A0%B9%E7%BE%8E%E8%A1%93%E9%A4%A8%E6%9C%AC%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 492,
    "page": "https://commons.wikimedia.org/wiki/File:%E7%AE%B1%E6%A0%B9%E7%BE%8E%E8%A1%93%E9%A4%A8%E6%9C%AC%E9%A4%A8.jpg",
    "author": "Hakone museum",
    "license": "CC BY-SA 3.0"
  },
  "way/1060534182": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E8%BF%91%E4%BB%A3%E7%BE%8E%E8%A1%93%E9%A4%A8.JPG/960px-%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E8%BF%91%E4%BB%A3%E7%BE%8E%E8%A1%93%E9%A4%A8.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E8%BF%91%E4%BB%A3%E7%BE%8E%E8%A1%93%E9%A4%A8.JPG/250px-%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E8%BF%91%E4%BB%A3%E7%BE%8E%E8%A1%93%E9%A4%A8.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%8C%97%E6%B5%B7%E9%81%93%E7%AB%8B%E8%BF%91%E4%BB%A3%E7%BE%8E%E8%A1%93%E9%A4%A8.JPG",
    "author": "K. Takeda at Japanese Wikipedia",
    "license": "CC BY-SA 3.0"
  },
  "way/1061555847": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Katsurahama_Aquarium_01.jpg/960px-Katsurahama_Aquarium_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Katsurahama_Aquarium_01.jpg/250px-Katsurahama_Aquarium_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Katsurahama_Aquarium_01.jpg",
    "author": "Mugu-shisai",
    "license": "CC BY-SA 3.0"
  },
  "way/1065775336": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/b/b5/Ueno-zoo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b5/Ueno-zoo.jpg/250px-Ueno-zoo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Ueno-zoo.jpg",
    "author": "Los688",
    "license": "Public domain"
  },
  "way/1075846574": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/%E7%9F%B3%E5%B7%9D%E7%9C%8C%E4%B8%83%E5%B0%BE%E7%BE%8E%E8%A1%93%E9%A4%A8_Nanao_Art_Museum.jpg/960px-%E7%9F%B3%E5%B7%9D%E7%9C%8C%E4%B8%83%E5%B0%BE%E7%BE%8E%E8%A1%93%E9%A4%A8_Nanao_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1f/%E7%9F%B3%E5%B7%9D%E7%9C%8C%E4%B8%83%E5%B0%BE%E7%BE%8E%E8%A1%93%E9%A4%A8_Nanao_Art_Museum.jpg/250px-%E7%9F%B3%E5%B7%9D%E7%9C%8C%E4%B8%83%E5%B0%BE%E7%BE%8E%E8%A1%93%E9%A4%A8_Nanao_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E7%9F%B3%E5%B7%9D%E7%9C%8C%E4%B8%83%E5%B0%BE%E7%BE%8E%E8%A1%93%E9%A4%A8_Nanao_Art_Museum.jpg",
    "author": "Zangix",
    "license": "CC BY-SA 4.0"
  },
  "way/1081159332": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Meimeian06nt3200.jpg/960px-Meimeian06nt3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Meimeian06nt3200.jpg/250px-Meimeian06nt3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Meimeian06nt3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/1084419705": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Louvre_Sculpture_Museum%2C_Mie.jpg/960px-Louvre_Sculpture_Museum%2C_Mie.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Louvre_Sculpture_Museum%2C_Mie.jpg/250px-Louvre_Sculpture_Museum%2C_Mie.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Louvre_Sculpture_Museum,_Mie.jpg",
    "author": "Miyuki Meinaka",
    "license": "CC BY-SA 4.0"
  },
  "way/1094025331": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/Entrance_of_Mononoke_Village_-_1.jpg/960px-Entrance_of_Mononoke_Village_-_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cd/Entrance_of_Mononoke_Village_-_1.jpg/250px-Entrance_of_Mononoke_Village_-_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Entrance_of_Mononoke_Village_-_1.jpg",
    "author": "Kyu3a",
    "license": "CC BY-SA 4.0"
  },
  "way/1094025332": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Valley_of_Witches_under_construction_-_3.jpg/960px-Valley_of_Witches_under_construction_-_3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Valley_of_Witches_under_construction_-_3.jpg/250px-Valley_of_Witches_under_construction_-_3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Valley_of_Witches_under_construction_-_3.jpg",
    "author": "Kyu3",
    "license": "CC BY-SA 4.0"
  },
  "way/1094025333": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Satsuki_and_Mei%E2%80%99s_House_from_observation_platform_-_1.jpg/960px-Satsuki_and_Mei%E2%80%99s_House_from_observation_platform_-_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Satsuki_and_Mei%E2%80%99s_House_from_observation_platform_-_1.jpg/250px-Satsuki_and_Mei%E2%80%99s_House_from_observation_platform_-_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Satsuki_and_Mei%E2%80%99s_House_from_observation_platform_-_1.jpg",
    "author": "Kyu3",
    "license": "CC BY-SA 4.0"
  },
  "way/109503139": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/21_21_DESIGN_SIGHT.jpg/960px-21_21_DESIGN_SIGHT.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a3/21_21_DESIGN_SIGHT.jpg/250px-21_21_DESIGN_SIGHT.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:21_21_DESIGN_SIGHT.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/1135849071": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/%E6%98%8E%E6%B2%BB%E7%A5%9E%E5%AE%AEIMG_20220129_04.jpg/960px-%E6%98%8E%E6%B2%BB%E7%A5%9E%E5%AE%AEIMG_20220129_04.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/18/%E6%98%8E%E6%B2%BB%E7%A5%9E%E5%AE%AEIMG_20220129_04.jpg/250px-%E6%98%8E%E6%B2%BB%E7%A5%9E%E5%AE%AEIMG_20220129_04.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:%E6%98%8E%E6%B2%BB%E7%A5%9E%E5%AE%AEIMG_20220129_04.jpg",
    "author": "経済特区",
    "license": "CC BY-SA 4.0"
  },
  "way/1149555676": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Winkels_en_woningen_in_Boso_no_mura%2C_-21_maart_2014_a.jpg/960px-Winkels_en_woningen_in_Boso_no_mura%2C_-21_maart_2014_a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Winkels_en_woningen_in_Boso_no_mura%2C_-21_maart_2014_a.jpg/250px-Winkels_en_woningen_in_Boso_no_mura%2C_-21_maart_2014_a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 462,
    "page": "https://commons.wikimedia.org/wiki/File:Winkels_en_woningen_in_Boso_no_mura,_-21_maart_2014_a.jpg",
    "author": "Kunitaka NIIDATE",
    "license": "CC BY-SA 2.0"
  },
  "way/1160845825": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Hakenomori_Art_Museum.JPG/960px-Hakenomori_Art_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Hakenomori_Art_Museum.JPG/250px-Hakenomori_Art_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hakenomori_Art_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "way/1164799938": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/Tsuyama_Railroad_Educational_Museum_20160410.jpg/960px-Tsuyama_Railroad_Educational_Museum_20160410.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/Tsuyama_Railroad_Educational_Museum_20160410.jpg/250px-Tsuyama_Railroad_Educational_Museum_20160410.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 348,
    "page": "https://commons.wikimedia.org/wiki/File:Tsuyama_Railroad_Educational_Museum_20160410.jpg",
    "author": "Rsa",
    "license": "CC BY-SA 3.0"
  },
  "way/1197287138": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Port_of_Nagoya_Public_Aquarium_Exterior_%281%29%2C_Minato-machi_Minato_Ward_Nagoya_2022.jpg/960px-Port_of_Nagoya_Public_Aquarium_Exterior_%281%29%2C_Minato-machi_Minato_Ward_Nagoya_2022.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Port_of_Nagoya_Public_Aquarium_Exterior_%281%29%2C_Minato-machi_Minato_Ward_Nagoya_2022.jpg/250px-Port_of_Nagoya_Public_Aquarium_Exterior_%281%29%2C_Minato-machi_Minato_Ward_Nagoya_2022.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Port_of_Nagoya_Public_Aquarium_Exterior_(1),_Minato-machi_Minato_Ward_Nagoya_2022.jpg",
    "author": "Tomio344456",
    "license": "CC BY-SA 4.0"
  },
  "way/1220677132": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Kiki%27s_Museum_of_Literature.jpg/960px-Kiki%27s_Museum_of_Literature.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Kiki%27s_Museum_of_Literature.jpg/250px-Kiki%27s_Museum_of_Literature.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kiki%27s_Museum_of_Literature.jpg",
    "author": "しんぎんぐきゃっと",
    "license": "CC BY-SA 4.0"
  },
  "way/1237474532": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Kashihara_city_museum.jpg/960px-Kashihara_city_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Kashihara_city_museum.jpg/250px-Kashihara_city_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 291,
    "page": "https://commons.wikimedia.org/wiki/File:Kashihara_city_museum.jpg",
    "author": "アラツク",
    "license": "CC BY-SA 4.0"
  },
  "way/124878967": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/1/12/Female_Portrait_by_Fujishima_Takeji_%28Nagashima_Museum%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Female_Portrait_by_Fujishima_Takeji_%28Nagashima_Museum%29.jpg/250px-Female_Portrait_by_Fujishima_Takeji_%28Nagashima_Museum%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 876,
    "page": "https://commons.wikimedia.org/wiki/File:Female_Portrait_by_Fujishima_Takeji_(Nagashima_Museum).jpg",
    "author": "Fujishima Takeji",
    "license": "Public domain"
  },
  "way/1250788992": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/Yamamototei_entrance_shibamata_2009.JPG/960px-Yamamototei_entrance_shibamata_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/45/Yamamototei_entrance_shibamata_2009.JPG/250px-Yamamototei_entrance_shibamata_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Yamamototei_entrance_shibamata_2009.JPG",
    "author": "Kamemaru2000",
    "license": "CC BY-SA 3.0"
  },
  "way/1272459717": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3e/Zuishinin_Kyoto03s3s4592.jpg/960px-Zuishinin_Kyoto03s3s4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3e/Zuishinin_Kyoto03s3s4592.jpg/250px-Zuishinin_Kyoto03s3s4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Zuishinin_Kyoto03s3s4592.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/1282875870": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Tokyo_Disneyland_Cinderella_Castle_2023-07-02.jpg/960px-Tokyo_Disneyland_Cinderella_Castle_2023-07-02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Tokyo_Disneyland_Cinderella_Castle_2023-07-02.jpg/250px-Tokyo_Disneyland_Cinderella_Castle_2023-07-02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_Disneyland_Cinderella_Castle_2023-07-02.jpg",
    "author": "LMP 2001",
    "license": "CC BY-SA 4.0"
  },
  "way/1288853896": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/1/13/Kashihara-City_Insectarium.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Kashihara-City_Insectarium.JPG/250px-Kashihara-City_Insectarium.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Kashihara-City_Insectarium.JPG",
    "author": "Hiyotchi",
    "license": "CC BY-SA 3.0"
  },
  "way/128915152": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Nihondaira_zoo_06.jpg/960px-Nihondaira_zoo_06.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Nihondaira_zoo_06.jpg/250px-Nihondaira_zoo_06.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Nihondaira_zoo_06.jpg",
    "author": "Halowand",
    "license": "CC BY-SA 4.0"
  },
  "way/1304188965": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Kobe-kacyoen4333.JPG/960px-Kobe-kacyoen4333.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Kobe-kacyoen4333.JPG/250px-Kobe-kacyoen4333.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kobe-kacyoen4333.JPG",
    "author": "ja:User:Nnn",
    "license": "CC BY-SA 3.0"
  },
  "way/130886674": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Hakone_Venetian_Glass_Museum.jpg/960px-Hakone_Venetian_Glass_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Hakone_Venetian_Glass_Museum.jpg/250px-Hakone_Venetian_Glass_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Hakone_Venetian_Glass_Museum.jpg",
    "author": "Flow in edgewise",
    "license": "CC BY-SA 3.0"
  },
  "way/1317481827": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/%E3%82%B8%E3%83%96%E3%83%AA%E3%83%91%E3%83%BC%E3%82%AF%E9%9D%92%E6%98%A5%E3%81%AE%E4%B8%98.jpg/960px-%E3%82%B8%E3%83%96%E3%83%AA%E3%83%91%E3%83%BC%E3%82%AF%E9%9D%92%E6%98%A5%E3%81%AE%E4%B8%98.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/%E3%82%B8%E3%83%96%E3%83%AA%E3%83%91%E3%83%BC%E3%82%AF%E9%9D%92%E6%98%A5%E3%81%AE%E4%B8%98.jpg/250px-%E3%82%B8%E3%83%96%E3%83%AA%E3%83%91%E3%83%BC%E3%82%AF%E9%9D%92%E6%98%A5%E3%81%AE%E4%B8%98.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:%E3%82%B8%E3%83%96%E3%83%AA%E3%83%91%E3%83%BC%E3%82%AF%E9%9D%92%E6%98%A5%E3%81%AE%E4%B8%98.jpg",
    "author": "Sanoth24",
    "license": "CC BY-SA 4.0"
  },
  "way/1317528578": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Omogo_sangaku_hakubutukan_museum.jpg/960px-Omogo_sangaku_hakubutukan_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/66/Omogo_sangaku_hakubutukan_museum.jpg/250px-Omogo_sangaku_hakubutukan_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Omogo_sangaku_hakubutukan_museum.jpg",
    "author": "As6022014",
    "license": "Public domain"
  },
  "way/1318950415": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Saku_Municipal_Museum_of_Modern_Art.jpg/960px-Saku_Municipal_Museum_of_Modern_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/94/Saku_Municipal_Museum_of_Modern_Art.jpg/250px-Saku_Municipal_Museum_of_Modern_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Saku_Municipal_Museum_of_Modern_Art.jpg",
    "author": "photo: Qurren ( talk ) Taken with Canon PowerShot G9 X",
    "license": "CC BY-SA 4.0"
  },
  "way/1318991893": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Hino_City_History_Museum_of_Shinsen-gumi.JPG/960px-Hino_City_History_Museum_of_Shinsen-gumi.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/23/Hino_City_History_Museum_of_Shinsen-gumi.JPG/250px-Hino_City_History_Museum_of_Shinsen-gumi.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hino_City_History_Museum_of_Shinsen-gumi.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "way/1321807790": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/Sakurayama-hachimangu_Takayama_Gifu_pref04s3s3990.jpg/960px-Sakurayama-hachimangu_Takayama_Gifu_pref04s3s3990.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/Sakurayama-hachimangu_Takayama_Gifu_pref04s3s3990.jpg/250px-Sakurayama-hachimangu_Takayama_Gifu_pref04s3s3990.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Sakurayama-hachimangu_Takayama_Gifu_pref04s3s3990.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/133340564": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Nihon_mingeikan_meguro_2009.JPG/960px-Nihon_mingeikan_meguro_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/Nihon_mingeikan_meguro_2009.JPG/250px-Nihon_mingeikan_meguro_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Nihon_mingeikan_meguro_2009.JPG",
    "author": "Kamemaru2000",
    "license": "CC BY-SA 3.0"
  },
  "way/134721523": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Kyushu_National_Museum_%E4%B9%9D%E5%B7%9E%E5%9B%BD%E7%AB%8B%E5%8D%9A%E7%89%A9%E9%A4%A8_01.jpg/960px-Kyushu_National_Museum_%E4%B9%9D%E5%B7%9E%E5%9B%BD%E7%AB%8B%E5%8D%9A%E7%89%A9%E9%A4%A8_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/Kyushu_National_Museum_%E4%B9%9D%E5%B7%9E%E5%9B%BD%E7%AB%8B%E5%8D%9A%E7%89%A9%E9%A4%A8_01.jpg/250px-Kyushu_National_Museum_%E4%B9%9D%E5%B7%9E%E5%9B%BD%E7%AB%8B%E5%8D%9A%E7%89%A9%E9%A4%A8_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kyushu_National_Museum_%E4%B9%9D%E5%B7%9E%E5%9B%BD%E7%AB%8B%E5%8D%9A%E7%89%A9%E9%A4%A8_01.jpg",
    "author": "ノボホショコロトソ",
    "license": "CC BY 4.0"
  },
  "way/1347559499": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Minato_City_Local_History_Museum_01.jpg/960px-Minato_City_Local_History_Museum_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bf/Minato_City_Local_History_Museum_01.jpg/250px-Minato_City_Local_History_Museum_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Minato_City_Local_History_Museum_01.jpg",
    "author": "電車(新幹線)でゴー！",
    "license": "CC BY-SA 4.0"
  },
  "way/134923823": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Aqua_Field_Shibakoen.jpg/960px-Aqua_Field_Shibakoen.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/ba/Aqua_Field_Shibakoen.jpg/250px-Aqua_Field_Shibakoen.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Aqua_Field_Shibakoen.jpg",
    "author": "NMaia",
    "license": "CC BY-SA 3.0"
  },
  "way/135838556": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/Tobacco_%26_Salt_Museum_%28Tokyo%29.JPG/960px-Tobacco_%26_Salt_Museum_%28Tokyo%29.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/Tobacco_%26_Salt_Museum_%28Tokyo%29.JPG/250px-Tobacco_%26_Salt_Museum_%28Tokyo%29.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:Tobacco_%26_Salt_Museum_(Tokyo).JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "way/1359067347": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Kinosaki_Marine_World001.jpg/960px-Kinosaki_Marine_World001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Kinosaki_Marine_World001.jpg/250px-Kinosaki_Marine_World001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:Kinosaki_Marine_World001.jpg",
    "author": "Hashi photo",
    "license": "CC BY 3.0"
  },
  "way/1381640051": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Adachi_Museum_of_Art10st3200.jpg/960px-Adachi_Museum_of_Art10st3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Adachi_Museum_of_Art10st3200.jpg/250px-Adachi_Museum_of_Art10st3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Adachi_Museum_of_Art10st3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/1382555824": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Aquamarine_Fukushima_20100124.JPG/960px-Aquamarine_Fukushima_20100124.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Aquamarine_Fukushima_20100124.JPG/250px-Aquamarine_Fukushima_20100124.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Aquamarine_Fukushima_20100124.JPG",
    "author": "DAJF",
    "license": "CC BY-SA 3.0"
  },
  "way/1383681430": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Yokohama-Tramport-00.jpg/960px-Yokohama-Tramport-00.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Yokohama-Tramport-00.jpg/250px-Yokohama-Tramport-00.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Yokohama-Tramport-00.jpg",
    "author": "Rs1421",
    "license": "CC BY-SA 3.0"
  },
  "way/139043736": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Ota-Memorial-Museum-Harajuku-01.jpg/960px-Ota-Memorial-Museum-Harajuku-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c5/Ota-Memorial-Museum-Harajuku-01.jpg/250px-Ota-Memorial-Museum-Harajuku-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Ota-Memorial-Museum-Harajuku-01.jpg",
    "author": "Rs1421",
    "license": "CC BY-SA 3.0"
  },
  "way/139972313": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Nezu_museum_entrance_tokyo_2014.jpg/960px-Nezu_museum_entrance_tokyo_2014.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Nezu_museum_entrance_tokyo_2014.jpg/250px-Nezu_museum_entrance_tokyo_2014.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 458,
    "page": "https://commons.wikimedia.org/wiki/File:Nezu_museum_entrance_tokyo_2014.jpg",
    "author": "Kentin",
    "license": "CC BY-SA 3.0"
  },
  "way/144379628": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Yasukuni_Yusyukan_2.jpg/960px-Yasukuni_Yusyukan_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Yasukuni_Yusyukan_2.jpg/250px-Yasukuni_Yusyukan_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Yasukuni_Yusyukan_2.jpg",
    "author": "Wikimedia Commons",
    "license": "CC BY-SA 3.0"
  },
  "way/145344198": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Shitamachi-museum-ueno-japan.jpg/960px-Shitamachi-museum-ueno-japan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Shitamachi-museum-ueno-japan.jpg/250px-Shitamachi-museum-ueno-japan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 414,
    "page": "https://commons.wikimedia.org/wiki/File:Shitamachi-museum-ueno-japan.jpg",
    "author": "Tarourashima",
    "license": "Public domain"
  },
  "way/145501856": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Sannomaru_Shozokan_190928a.jpg/960px-Sannomaru_Shozokan_190928a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b1/Sannomaru_Shozokan_190928a.jpg/250px-Sannomaru_Shozokan_190928a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Sannomaru_Shozokan_190928a.jpg",
    "author": "江戸村のとくぞう",
    "license": "CC BY-SA 4.0"
  },
  "way/1455704574": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Futami_Sea_Paradise_20100516.jpg/960px-Futami_Sea_Paradise_20100516.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Futami_Sea_Paradise_20100516.jpg/250px-Futami_Sea_Paradise_20100516.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Futami_Sea_Paradise_20100516.jpg",
    "author": "Xjm91587",
    "license": "Public domain"
  },
  "way/1456231559": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Komyoji_Rurikoin%2C_Reflection_of_Fresh_Green_Maple_Leaves_02.jpg/960px-Komyoji_Rurikoin%2C_Reflection_of_Fresh_Green_Maple_Leaves_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Komyoji_Rurikoin%2C_Reflection_of_Fresh_Green_Maple_Leaves_02.jpg/250px-Komyoji_Rurikoin%2C_Reflection_of_Fresh_Green_Maple_Leaves_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Komyoji_Rurikoin,_Reflection_of_Fresh_Green_Maple_Leaves_02.jpg",
    "author": "Naokijp",
    "license": "CC BY-SA 4.0"
  },
  "way/147856307": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/Nagoya_City_Art_Museum01-r.jpg/960px-Nagoya_City_Art_Museum01-r.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/Nagoya_City_Art_Museum01-r.jpg/250px-Nagoya_City_Art_Museum01-r.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Nagoya_City_Art_Museum01-r.jpg",
    "author": "Oilstreet ( talk )",
    "license": "CC BY-SA 3.0"
  },
  "way/1521383623": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/180501_Kakamigahara_Aerospace_Science_Museum.jpg/960px-180501_Kakamigahara_Aerospace_Science_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/180501_Kakamigahara_Aerospace_Science_Museum.jpg/250px-180501_Kakamigahara_Aerospace_Science_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:180501_Kakamigahara_Aerospace_Science_Museum.jpg",
    "author": "名古屋太郎",
    "license": "CC BY-SA 4.0"
  },
  "way/153182207": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Tokyo-Metropolitan-Gymnasium_Entrance.jpg/960px-Tokyo-Metropolitan-Gymnasium_Entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Tokyo-Metropolitan-Gymnasium_Entrance.jpg/250px-Tokyo-Metropolitan-Gymnasium_Entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo-Metropolitan-Gymnasium_Entrance.jpg",
    "author": "MaedaAkihiko",
    "license": "CC0"
  },
  "way/153789019": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/f/ff/Inokasira-sizen-bunkaen.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Inokasira-sizen-bunkaen.jpg/250px-Inokasira-sizen-bunkaen.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Inokasira-sizen-bunkaen.jpg",
    "author": "No machine-readable author provided. Kazubon~commonswiki as…",
    "license": "Public domain"
  },
  "way/156324994": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Itabashi_ku_ritsu_Bijutsukan_Gaikan_20200321.jpg/960px-Itabashi_ku_ritsu_Bijutsukan_Gaikan_20200321.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7f/Itabashi_ku_ritsu_Bijutsukan_Gaikan_20200321.jpg/250px-Itabashi_ku_ritsu_Bijutsukan_Gaikan_20200321.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Itabashi_ku_ritsu_Bijutsukan_Gaikan_20200321.jpg",
    "author": "板橋区Open Photo",
    "license": "CC BY 4.0"
  },
  "way/15772074": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/Shinjuku_Gyoen_National_Garden_-_sakura_3.JPG/960px-Shinjuku_Gyoen_National_Garden_-_sakura_3.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/Shinjuku_Gyoen_National_Garden_-_sakura_3.JPG/250px-Shinjuku_Gyoen_National_Garden_-_sakura_3.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 417,
    "page": "https://commons.wikimedia.org/wiki/File:Shinjuku_Gyoen_National_Garden_-_sakura_3.JPG",
    "author": "Kakidai",
    "license": "CC BY-SA 3.0"
  },
  "way/160511084": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/d/dc/Tokorozawa_Aviation_Museum_in_Koku-koen_park_060910.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/Tokorozawa_Aviation_Museum_in_Koku-koen_park_060910.jpg/250px-Tokorozawa_Aviation_Museum_in_Koku-koen_park_060910.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 302,
    "page": "https://commons.wikimedia.org/wiki/File:Tokorozawa_Aviation_Museum_in_Koku-koen_park_060910.jpg",
    "author": "Tokoroten",
    "license": "Public domain"
  },
  "way/161011785": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/Tokyo_Metropolitan_Teien_Art_Museum.jpg/960px-Tokyo_Metropolitan_Teien_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fa/Tokyo_Metropolitan_Teien_Art_Museum.jpg/250px-Tokyo_Metropolitan_Teien_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 434,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_Metropolitan_Teien_Art_Museum.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/161274269": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Pond_-_Institute_for_Nature_Study%2C_Tokyo_-_DSC02096.JPG/960px-Pond_-_Institute_for_Nature_Study%2C_Tokyo_-_DSC02096.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Pond_-_Institute_for_Nature_Study%2C_Tokyo_-_DSC02096.JPG/250px-Pond_-_Institute_for_Nature_Study%2C_Tokyo_-_DSC02096.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Pond_-_Institute_for_Nature_Study,_Tokyo_-_DSC02096.JPG",
    "author": "Daderot",
    "license": "CC0"
  },
  "way/161326474": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/f/f4/Machida_City_Museum_of_Graphic_Arts.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/Machida_City_Museum_of_Graphic_Arts.jpg/250px-Machida_City_Museum_of_Graphic_Arts.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Machida_City_Museum_of_Graphic_Arts.jpg",
    "author": "U-Kane",
    "license": "CC BY-SA 4.0"
  },
  "way/161786418": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Hamura_Zoo_20100425.jpg/960px-Hamura_Zoo_20100425.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/Hamura_Zoo_20100425.jpg/250px-Hamura_Zoo_20100425.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hamura_Zoo_20100425.jpg",
    "author": "Hanasakijijii at Japanese Wikipedia This photo was taken wi…",
    "license": "CC BY-SA 3.0"
  },
  "way/162931817": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Sinagawa_Aquarium.jpg/960px-Sinagawa_Aquarium.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Sinagawa_Aquarium.jpg/250px-Sinagawa_Aquarium.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 358,
    "page": "https://commons.wikimedia.org/wiki/File:Sinagawa_Aquarium.jpg",
    "author": "DoWhile",
    "license": "Public domain"
  },
  "way/164689197": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Yomiuriland-20100411.jpg/960px-Yomiuriland-20100411.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Yomiuriland-20100411.jpg/250px-Yomiuriland-20100411.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Yomiuriland-20100411.jpg",
    "author": "Rsa",
    "license": "CC BY-SA 3.0"
  },
  "way/165922210": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/%E6%9C%AD%E5%B9%8C%E3%81%AE%E6%96%87%E5%AD%A6%E9%A4%A8.JPG/960px-%E6%9C%AD%E5%B9%8C%E3%81%AE%E6%96%87%E5%AD%A6%E9%A4%A8.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/14/%E6%9C%AD%E5%B9%8C%E3%81%AE%E6%96%87%E5%AD%A6%E9%A4%A8.JPG/250px-%E6%9C%AD%E5%B9%8C%E3%81%AE%E6%96%87%E5%AD%A6%E9%A4%A8.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E6%9C%AD%E5%B9%8C%E3%81%AE%E6%96%87%E5%AD%A6%E9%A4%A8.JPG",
    "author": "下記参照",
    "license": "Public domain"
  },
  "way/166094517": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/%E3%83%89%E3%82%A4%E3%83%84%E6%9D%91%E3%82%A4%E3%83%AB%E3%83%9F.jpg/960px-%E3%83%89%E3%82%A4%E3%83%84%E6%9D%91%E3%82%A4%E3%83%AB%E3%83%9F.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/%E3%83%89%E3%82%A4%E3%83%84%E6%9D%91%E3%82%A4%E3%83%AB%E3%83%9F.jpg/250px-%E3%83%89%E3%82%A4%E3%83%84%E6%9D%91%E3%82%A4%E3%83%AB%E3%83%9F.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 418,
    "page": "https://commons.wikimedia.org/wiki/File:%E3%83%89%E3%82%A4%E3%83%84%E6%9D%91%E3%82%A4%E3%83%AB%E3%83%9F.jpg",
    "author": "Xser21",
    "license": "CC BY-SA 4.0"
  },
  "way/168230264": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/Natsume_Soseki_Memorial_Museum_2017-10-08.jpg/960px-Natsume_Soseki_Memorial_Museum_2017-10-08.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/Natsume_Soseki_Memorial_Museum_2017-10-08.jpg/250px-Natsume_Soseki_Memorial_Museum_2017-10-08.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Natsume_Soseki_Memorial_Museum_2017-10-08.jpg",
    "author": "Asanagi",
    "license": "CC0"
  },
  "way/169652278": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/a/ae/Fukuoka_zoo_entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Fukuoka_zoo_entrance.jpg/250px-Fukuoka_zoo_entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Fukuoka_zoo_entrance.jpg",
    "author": "Pontafon",
    "license": "CC BY-SA 3.0"
  },
  "way/172407311": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/Kyodo_no_Mori_Historic_Buildings.jpg/960px-Kyodo_no_Mori_Historic_Buildings.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/Kyodo_no_Mori_Historic_Buildings.jpg/250px-Kyodo_no_Mori_Historic_Buildings.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kyodo_no_Mori_Historic_Buildings.jpg",
    "author": "Bryanmackinnon",
    "license": "Public domain"
  },
  "way/173001759": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/Kurashiki_Ivy_Square04nt3200.jpg/960px-Kurashiki_Ivy_Square04nt3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d7/Kurashiki_Ivy_Square04nt3200.jpg/250px-Kurashiki_Ivy_Square04nt3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Kurashiki_Ivy_Square04nt3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/173226201": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Kyu_Asakura_House_20241020.jpg/960px-Kyu_Asakura_House_20241020.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Kyu_Asakura_House_20241020.jpg/250px-Kyu_Asakura_House_20241020.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Kyu_Asakura_House_20241020.jpg",
    "author": "This Photo was taken by Supanut Arunoprayote . Feel free to…",
    "license": "CC BY 4.0"
  },
  "way/173693696": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Osaka_municipal_museum_of_art01s3200.jpg/960px-Osaka_municipal_museum_of_art01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Osaka_municipal_museum_of_art01s3200.jpg/250px-Osaka_municipal_museum_of_art01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Osaka_municipal_museum_of_art01s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/176321459": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5f/Tsurumi-ryokuchi3-R.jpg/960px-Tsurumi-ryokuchi3-R.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5f/Tsurumi-ryokuchi3-R.jpg/250px-Tsurumi-ryokuchi3-R.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Tsurumi-ryokuchi3-R.jpg",
    "author": "Oilstreet ( talk )",
    "license": "CC BY-SA 3.0"
  },
  "way/177976248": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Tora-san_Museum.JPG/960px-Tora-san_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Tora-san_Museum.JPG/250px-Tora-san_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tora-san_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "way/179243819": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Denkoku-no_Mori_%28Yonezawa_City_Uesugi_Museum%29.jpg/960px-Denkoku-no_Mori_%28Yonezawa_City_Uesugi_Museum%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Denkoku-no_Mori_%28Yonezawa_City_Uesugi_Museum%29.jpg/250px-Denkoku-no_Mori_%28Yonezawa_City_Uesugi_Museum%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Denkoku-no_Mori_(Yonezawa_City_Uesugi_Museum).jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/182326230": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Grampus_griseus_by_OpenCage.jpg/960px-Grampus_griseus_by_OpenCage.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Grampus_griseus_by_OpenCage.jpg/250px-Grampus_griseus_by_OpenCage.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 640,
    "page": "https://commons.wikimedia.org/wiki/File:Grampus_griseus_by_OpenCage.jpg",
    "author": "Wikimedia Commons",
    "license": "CC BY-SA 2.5"
  },
  "way/182406175": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Umitamago1.JPG/960px-Umitamago1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Umitamago1.JPG/250px-Umitamago1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Umitamago1.JPG",
    "author": "大分帰省中",
    "license": "CC BY-SA 3.0"
  },
  "way/182492626": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/Disaster_Reduction_and_Human_Renovation_Institution.jpg/960px-Disaster_Reduction_and_Human_Renovation_Institution.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/Disaster_Reduction_and_Human_Renovation_Institution.jpg/250px-Disaster_Reduction_and_Human_Renovation_Institution.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 457,
    "page": "https://commons.wikimedia.org/wiki/File:Disaster_Reduction_and_Human_Renovation_Institution.jpg",
    "author": "KishujiRapid",
    "license": "CC BY-SA 4.0"
  },
  "way/182530400": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Kobe_city_museum02s3200.jpg/960px-Kobe_city_museum02s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Kobe_city_museum02s3200.jpg/250px-Kobe_city_museum02s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 492,
    "page": "https://commons.wikimedia.org/wiki/File:Kobe_city_museum02s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/182700070": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Kobe-ucc88.JPG/960px-Kobe-ucc88.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Kobe-ucc88.JPG/250px-Kobe-ucc88.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kobe-ucc88.JPG",
    "author": "Jnn",
    "license": "CC BY-SA 3.0"
  },
  "way/183170616": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/La_Villa_Espa%C3%B1ola_de_Shima%2C_Parque_Espa%C3%B1a_-_Plaza_de_Mayor.jpg/960px-La_Villa_Espa%C3%B1ola_de_Shima%2C_Parque_Espa%C3%B1a_-_Plaza_de_Mayor.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/La_Villa_Espa%C3%B1ola_de_Shima%2C_Parque_Espa%C3%B1a_-_Plaza_de_Mayor.jpg/250px-La_Villa_Espa%C3%B1ola_de_Shima%2C_Parque_Espa%C3%B1a_-_Plaza_de_Mayor.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:La_Villa_Espa%C3%B1ola_de_Shima,_Parque_Espa%C3%B1a_-_Plaza_de_Mayor.jpg",
    "author": "Yanajin33",
    "license": "CC BY-SA 3.0"
  },
  "way/183398105": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/1/12/Onshitsu.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Onshitsu.JPG/250px-Onshitsu.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Onshitsu.JPG",
    "author": "westnac",
    "license": "CC BY-SA 3.0"
  },
  "way/183967154": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Toba_Aquarium_front_view_2019.jpg/960px-Toba_Aquarium_front_view_2019.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Toba_Aquarium_front_view_2019.jpg/250px-Toba_Aquarium_front_view_2019.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Toba_Aquarium_front_view_2019.jpg",
    "author": "Miyuki Meinaka",
    "license": "CC BY-SA 4.0"
  },
  "way/186236840": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Gyoda_Kodaihasu-no-sato_Ancient_Lotus_Pond_1.jpg/960px-Gyoda_Kodaihasu-no-sato_Ancient_Lotus_Pond_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fe/Gyoda_Kodaihasu-no-sato_Ancient_Lotus_Pond_1.jpg/250px-Gyoda_Kodaihasu-no-sato_Ancient_Lotus_Pond_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Gyoda_Kodaihasu-no-sato_Ancient_Lotus_Pond_1.jpg",
    "author": "京浜にけ",
    "license": "CC BY-SA 3.0"
  },
  "way/191044572": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Tokyo_Sea_Life_Park_2.jpg/960px-Tokyo_Sea_Life_Park_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Tokyo_Sea_Life_Park_2.jpg/250px-Tokyo_Sea_Life_Park_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 439,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_Sea_Life_Park_2.jpg",
    "author": "Kakidai",
    "license": "CC BY-SA 4.0"
  },
  "way/192646740": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Nikko_Edo-Mura_7.jpg/960px-Nikko_Edo-Mura_7.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Nikko_Edo-Mura_7.jpg/250px-Nikko_Edo-Mura_7.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Nikko_Edo-Mura_7.jpg",
    "author": "Gene Jackson from Brooklyn, United States",
    "license": "CC BY-SA 2.0"
  },
  "way/196458884": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Kagoshima_Aquarium_2013-08A.JPG/960px-Kagoshima_Aquarium_2013-08A.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/65/Kagoshima_Aquarium_2013-08A.JPG/250px-Kagoshima_Aquarium_2013-08A.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Kagoshima_Aquarium_2013-08A.JPG",
    "author": "At by At",
    "license": "CC BY-SA 3.0"
  },
  "way/199428369": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Koto_Echujima_pool.jpg/960px-Koto_Echujima_pool.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Koto_Echujima_pool.jpg/250px-Koto_Echujima_pool.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Koto_Echujima_pool.jpg",
    "author": "Tengusabaki",
    "license": "CC BY-SA 4.0"
  },
  "way/20028327": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Koishikawa_Korakuen_%282008.09%29.JPG/960px-Koishikawa_Korakuen_%282008.09%29.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/95/Koishikawa_Korakuen_%282008.09%29.JPG/250px-Koishikawa_Korakuen_%282008.09%29.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Koishikawa_Korakuen_(2008.09).JPG",
    "author": "Lombroso",
    "license": "Public domain"
  },
  "way/200858353": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Hirakata_Park.jpg/960px-Hirakata_Park.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4a/Hirakata_Park.jpg/250px-Hirakata_Park.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hirakata_Park.jpg",
    "author": "Japan Maik",
    "license": "CC BY-SA 3.0"
  },
  "way/203538370": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Tokyo_Disney_Sea_Mountain.jpg/960px-Tokyo_Disney_Sea_Mountain.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/06/Tokyo_Disney_Sea_Mountain.jpg/250px-Tokyo_Disney_Sea_Mountain.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_Disney_Sea_Mountain.jpg",
    "author": "CasinoKat",
    "license": "CC BY-SA 3.0"
  },
  "way/203960902": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/NMNC01s3200.jpg/960px-NMNC01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/NMNC01s3200.jpg/250px-NMNC01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:NMNC01s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/203960903": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/National_museum_of_western_art05s3200.jpg/960px-National_museum_of_western_art05s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/National_museum_of_western_art05s3200.jpg/250px-National_museum_of_western_art05s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:National_museum_of_western_art05s3200.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "way/204268632": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Gate_of_Utsunomiya_Zoo.jpg/960px-Gate_of_Utsunomiya_Zoo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Gate_of_Utsunomiya_Zoo.jpg/250px-Gate_of_Utsunomiya_Zoo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Gate_of_Utsunomiya_Zoo.jpg",
    "author": "Indiana jo",
    "license": "CC BY-SA 4.0"
  },
  "way/209190478": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/a/a8/ASAKURA_Museum_of_Sculpture_20051002.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/ASAKURA_Museum_of_Sculpture_20051002.jpg/250px-ASAKURA_Museum_of_Sculpture_20051002.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:ASAKURA_Museum_of_Sculpture_20051002.jpg",
    "author": "ja:利用者:Jmho",
    "license": "Public domain"
  },
  "way/209262408": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Hikone_Castle_November_2016_-01.jpg/960px-Hikone_Castle_November_2016_-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/69/Hikone_Castle_November_2016_-01.jpg/250px-Hikone_Castle_November_2016_-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 730,
    "page": "https://commons.wikimedia.org/wiki/File:Hikone_Castle_November_2016_-01.jpg",
    "author": "Martin Falbisoner",
    "license": "CC BY-SA 4.0"
  },
  "way/210616030": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/FukuokaCity_Museum_2018.jpg/960px-FukuokaCity_Museum_2018.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/FukuokaCity_Museum_2018.jpg/250px-FukuokaCity_Museum_2018.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:FukuokaCity_Museum_2018.jpg",
    "author": "Nkmr844",
    "license": "CC BY-SA 4.0"
  },
  "way/210921872": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Youkoukan_Wharf.jpg/960px-Youkoukan_Wharf.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Youkoukan_Wharf.jpg/250px-Youkoukan_Wharf.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Youkoukan_Wharf.jpg",
    "author": "藤谷良秀(Yoshihide Fujitani)",
    "license": "CC BY-SA 4.0"
  },
  "way/211459573": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/%E6%9D%B1%E4%BA%AC%E3%82%B5%E3%83%9E%E3%83%BC%E3%83%A9%E3%83%B3%E3%83%89.jpg/960px-%E6%9D%B1%E4%BA%AC%E3%82%B5%E3%83%9E%E3%83%BC%E3%83%A9%E3%83%B3%E3%83%89.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/%E6%9D%B1%E4%BA%AC%E3%82%B5%E3%83%9E%E3%83%BC%E3%83%A9%E3%83%B3%E3%83%89.jpg/250px-%E6%9D%B1%E4%BA%AC%E3%82%B5%E3%83%9E%E3%83%BC%E3%83%A9%E3%83%B3%E3%83%89.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E6%9D%B1%E4%BA%AC%E3%82%B5%E3%83%9E%E3%83%BC%E3%83%A9%E3%83%B3%E3%83%89.jpg",
    "author": "Hanasakijijii",
    "license": "CC BY-SA 3.0"
  },
  "way/213842521": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Capybaras_in_Saitama_Children%27s_Zoo.JPG/960px-Capybaras_in_Saitama_Children%27s_Zoo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Capybaras_in_Saitama_Children%27s_Zoo.JPG/250px-Capybaras_in_Saitama_Children%27s_Zoo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 526,
    "page": "https://commons.wikimedia.org/wiki/File:Capybaras_in_Saitama_Children%27s_Zoo.JPG",
    "author": "Doricono",
    "license": "CC BY-SA 3.0"
  },
  "way/213903406": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Higashimatsuyama_Peace_Museum_Of_Saitama_1.JPG/960px-Higashimatsuyama_Peace_Museum_Of_Saitama_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Higashimatsuyama_Peace_Museum_Of_Saitama_1.JPG/250px-Higashimatsuyama_Peace_Museum_Of_Saitama_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Higashimatsuyama_Peace_Museum_Of_Saitama_1.JPG",
    "author": "京浜にけ",
    "license": "CC BY-SA 3.0"
  },
  "way/216404934": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/40/2023%E5%B9%B47%E6%9C%88-%E5%9D%82%E4%B8%8A%E4%B9%8B%E9%9B%B2%E5%8D%9A%E7%89%A9%E9%A4%A8A.jpg/960px-2023%E5%B9%B47%E6%9C%88-%E5%9D%82%E4%B8%8A%E4%B9%8B%E9%9B%B2%E5%8D%9A%E7%89%A9%E9%A4%A8A.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/40/2023%E5%B9%B47%E6%9C%88-%E5%9D%82%E4%B8%8A%E4%B9%8B%E9%9B%B2%E5%8D%9A%E7%89%A9%E9%A4%A8A.jpg/250px-2023%E5%B9%B47%E6%9C%88-%E5%9D%82%E4%B8%8A%E4%B9%8B%E9%9B%B2%E5%8D%9A%E7%89%A9%E9%A4%A8A.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:2023%E5%B9%B47%E6%9C%88-%E5%9D%82%E4%B8%8A%E4%B9%8B%E9%9B%B2%E5%8D%9A%E7%89%A9%E9%A4%A8A.jpg",
    "author": "建園春秋",
    "license": "CC BY-SA 4.0"
  },
  "way/218650220": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Nakagusuku_Castle25bs3104.jpg/960px-Nakagusuku_Castle25bs3104.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Nakagusuku_Castle25bs3104.jpg/250px-Nakagusuku_Castle25bs3104.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Nakagusuku_Castle25bs3104.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/220350604": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Nagano_Prefectural_Art_Museum_2021-12_1.jpg/960px-Nagano_Prefectural_Art_Museum_2021-12_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Nagano_Prefectural_Art_Museum_2021-12_1.jpg/250px-Nagano_Prefectural_Art_Museum_2021-12_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Nagano_Prefectural_Art_Museum_2021-12_1.jpg",
    "author": "photo: Qurren ( talk ) Taken with Canon PowerShot G9 X",
    "license": "CC BY-SA 4.0"
  },
  "way/221599485": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Shimonoseki_Aquarium_20170811-1.jpg/960px-Shimonoseki_Aquarium_20170811-1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/bb/Shimonoseki_Aquarium_20170811-1.jpg/250px-Shimonoseki_Aquarium_20170811-1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Shimonoseki_Aquarium_20170811-1.jpg",
    "author": "そらみみ",
    "license": "CC BY-SA 4.0"
  },
  "way/224935640": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Shinagawa_historical_museum_2009.JPG/960px-Shinagawa_historical_museum_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3f/Shinagawa_historical_museum_2009.JPG/250px-Shinagawa_historical_museum_2009.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Shinagawa_historical_museum_2009.JPG",
    "author": "Kamemaru2000",
    "license": "CC BY-SA 3.0"
  },
  "way/22562412": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Kiyosumi-1.JPG/960px-Kiyosumi-1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Kiyosumi-1.JPG/250px-Kiyosumi-1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kiyosumi-1.JPG",
    "author": "Irina Gelbukh",
    "license": "CC BY-SA 3.0"
  },
  "way/226831546": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/The_miyagi_museum_of_art01s3872.jpg/960px-The_miyagi_museum_of_art01s3872.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/The_miyagi_museum_of_art01s3872.jpg/250px-The_miyagi_museum_of_art01s3872.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:The_miyagi_museum_of_art01s3872.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/229500769": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Seimei_Bunko_Library_%28Katsu_Kaishu_Memorial_Museum%29_02.jpg/960px-Seimei_Bunko_Library_%28Katsu_Kaishu_Memorial_Museum%29_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/34/Seimei_Bunko_Library_%28Katsu_Kaishu_Memorial_Museum%29_02.jpg/250px-Seimei_Bunko_Library_%28Katsu_Kaishu_Memorial_Museum%29_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Seimei_Bunko_Library_(Katsu_Kaishu_Memorial_Museum)_02.jpg",
    "author": "Suikotei",
    "license": "CC BY-SA 4.0"
  },
  "way/231449111": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/Osaka_science_museum01s3200.jpg/960px-Osaka_science_museum01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/df/Osaka_science_museum01s3200.jpg/250px-Osaka_science_museum01s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Osaka_science_museum01s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/231449189": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/The_National_Museum_of_Art%2C_Osaka_2026.jpg/960px-The_National_Museum_of_Art%2C_Osaka_2026.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/The_National_Museum_of_Art%2C_Osaka_2026.jpg/250px-The_National_Museum_of_Art%2C_Osaka_2026.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 800,
    "page": "https://commons.wikimedia.org/wiki/File:The_National_Museum_of_Art,_Osaka_2026.jpg",
    "author": "Sakai Yayoi",
    "license": "CC0"
  },
  "way/233537609": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Toyota_Automobile_Museum_entrance_2013_September.jpg/960px-Toyota_Automobile_Museum_entrance_2013_September.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Toyota_Automobile_Museum_entrance_2013_September.jpg/250px-Toyota_Automobile_Museum_entrance_2013_September.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Toyota_Automobile_Museum_entrance_2013_September.jpg",
    "author": "Morio",
    "license": "CC BY-SA 3.0"
  },
  "way/234510746": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Inuyama_Castle_%281%29%2C_Kitakoken_Inuyama_Inuyama_City_2023.jpg/960px-Inuyama_Castle_%281%29%2C_Kitakoken_Inuyama_Inuyama_City_2023.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Inuyama_Castle_%281%29%2C_Kitakoken_Inuyama_Inuyama_City_2023.jpg/250px-Inuyama_Castle_%281%29%2C_Kitakoken_Inuyama_Inuyama_City_2023.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Inuyama_Castle_(1),_Kitakoken_Inuyama_Inuyama_City_2023.jpg",
    "author": "Tomio344456",
    "license": "CC BY-SA 4.0"
  },
  "way/236804433": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Fukushima_Prefectural_Museum_of_Art_202605.jpg/960px-Fukushima_Prefectural_Museum_of_Art_202605.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4f/Fukushima_Prefectural_Museum_of_Art_202605.jpg/250px-Fukushima_Prefectural_Museum_of_Art_202605.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Fukushima_Prefectural_Museum_of_Art_202605.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/236942009": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Himeji_Koukoen32n4592.jpg/960px-Himeji_Koukoen32n4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Himeji_Koukoen32n4592.jpg/250px-Himeji_Koukoen32n4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Himeji_Koukoen32n4592.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/23707900": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Himeji_Castle%2C_Hy%C5%8Dgo_Prefecture%3B_August_2018_%2804%29.jpg/960px-Himeji_Castle%2C_Hy%C5%8Dgo_Prefecture%3B_August_2018_%2804%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0d/Himeji_Castle%2C_Hy%C5%8Dgo_Prefecture%3B_August_2018_%2804%29.jpg/250px-Himeji_Castle%2C_Hy%C5%8Dgo_Prefecture%3B_August_2018_%2804%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 396,
    "page": "https://commons.wikimedia.org/wiki/File:Himeji_Castle,_Hy%C5%8Dgo_Prefecture;_August_2018_(04).jpg",
    "author": "_steffen",
    "license": "CC BY-SA 2.0"
  },
  "way/238017346": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/Entrance_gate_of_the_Akita_Omoriyama_Zoo_20260628a.jpg/960px-Entrance_gate_of_the_Akita_Omoriyama_Zoo_20260628a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9d/Entrance_gate_of_the_Akita_Omoriyama_Zoo_20260628a.jpg/250px-Entrance_gate_of_the_Akita_Omoriyama_Zoo_20260628a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Entrance_gate_of_the_Akita_Omoriyama_Zoo_20260628a.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/238421840": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/a/a1/Himeji-peace-museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a1/Himeji-peace-museum.jpg/250px-Himeji-peace-museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Himeji-peace-museum.jpg",
    "author": "Terumasa",
    "license": "CC BY-SA 3.0"
  },
  "way/238681908": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Arakawa_yuen_wheel.jpg/960px-Arakawa_yuen_wheel.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Arakawa_yuen_wheel.jpg/250px-Arakawa_yuen_wheel.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 1138,
    "page": "https://commons.wikimedia.org/wiki/File:Arakawa_yuen_wheel.jpg",
    "author": "jmho",
    "license": "Public domain"
  },
  "way/238997415": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Fukuoka_Science_Museum_20170203-2.jpg/960px-Fukuoka_Science_Museum_20170203-2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c8/Fukuoka_Science_Museum_20170203-2.jpg/250px-Fukuoka_Science_Museum_20170203-2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Fukuoka_Science_Museum_20170203-2.jpg",
    "author": "そらみみ",
    "license": "CC BY-SA 4.0"
  },
  "way/23991653": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Chiba_Prefectural_Museum_of_Art_2010.jpg/960px-Chiba_Prefectural_Museum_of_Art_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/22/Chiba_Prefectural_Museum_of_Art_2010.jpg/250px-Chiba_Prefectural_Museum_of_Art_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 440,
    "page": "https://commons.wikimedia.org/wiki/File:Chiba_Prefectural_Museum_of_Art_2010.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/240000368": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/%E5%BE%A1%E6%89%80%E9%87%8E%E7%B8%84%E6%96%87%E5%8D%9A%E7%89%A9%E9%A4%A8.JPG/960px-%E5%BE%A1%E6%89%80%E9%87%8E%E7%B8%84%E6%96%87%E5%8D%9A%E7%89%A9%E9%A4%A8.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/%E5%BE%A1%E6%89%80%E9%87%8E%E7%B8%84%E6%96%87%E5%8D%9A%E7%89%A9%E9%A4%A8.JPG/250px-%E5%BE%A1%E6%89%80%E9%87%8E%E7%B8%84%E6%96%87%E5%8D%9A%E7%89%A9%E9%A4%A8.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%BE%A1%E6%89%80%E9%87%8E%E7%B8%84%E6%96%87%E5%8D%9A%E7%89%A9%E9%A4%A8.JPG",
    "author": "小池 隆",
    "license": "CC BY 3.0"
  },
  "way/240742820": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Takayama_Jinya_inside_view_201706.jpg/960px-Takayama_Jinya_inside_view_201706.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Takayama_Jinya_inside_view_201706.jpg/250px-Takayama_Jinya_inside_view_201706.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Takayama_Jinya_inside_view_201706.jpg",
    "author": "Wpcpey",
    "license": "CC BY 4.0"
  },
  "way/243183188": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Nihonmonkeypark.JPG/960px-Nihonmonkeypark.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0f/Nihonmonkeypark.JPG/250px-Nihonmonkeypark.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 432,
    "page": "https://commons.wikimedia.org/wiki/File:Nihonmonkeypark.JPG",
    "author": "Hikaruwright",
    "license": "Public domain"
  },
  "way/244556179": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Umataka_Jomon_Museum.jpg/960px-Umataka_Jomon_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/Umataka_Jomon_Museum.jpg/250px-Umataka_Jomon_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 358,
    "page": "https://commons.wikimedia.org/wiki/File:Umataka_Jomon_Museum.jpg",
    "author": "photo: Qurren ( talk ) Taken with Canon IXY 430F (Digital I…",
    "license": "CC BY-SA 3.0"
  },
  "way/244789179": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/The_Museum_of_Modern_Art%2C_Kamakura_2009.jpg/960px-The_Museum_of_Modern_Art%2C_Kamakura_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e8/The_Museum_of_Modern_Art%2C_Kamakura_2009.jpg/250px-The_Museum_of_Modern_Art%2C_Kamakura_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 465,
    "page": "https://commons.wikimedia.org/wiki/File:The_Museum_of_Modern_Art,_Kamakura_2009.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/245395408": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/230727_Ichinoseki_City_Museum_Ichinoseki_Iwate_pref_Japan02s3.jpg/960px-230727_Ichinoseki_City_Museum_Ichinoseki_Iwate_pref_Japan02s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/230727_Ichinoseki_City_Museum_Ichinoseki_Iwate_pref_Japan02s3.jpg/250px-230727_Ichinoseki_City_Museum_Ichinoseki_Iwate_pref_Japan02s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:230727_Ichinoseki_City_Museum_Ichinoseki_Iwate_pref_Japan02s3.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "way/245395442": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Exterior_of_Iwate_Prefectural_Museum_20231103a.jpg/960px-Exterior_of_Iwate_Prefectural_Museum_20231103a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Exterior_of_Iwate_Prefectural_Museum_20231103a.jpg/250px-Exterior_of_Iwate_Prefectural_Museum_20231103a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Exterior_of_Iwate_Prefectural_Museum_20231103a.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/245401596": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Tohoku_Rekishi_Hakubutsukan_2008-11.jpg/960px-Tohoku_Rekishi_Hakubutsukan_2008-11.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4c/Tohoku_Rekishi_Hakubutsukan_2008-11.jpg/250px-Tohoku_Rekishi_Hakubutsukan_2008-11.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 438,
    "page": "https://commons.wikimedia.org/wiki/File:Tohoku_Rekishi_Hakubutsukan_2008-11.jpg",
    "author": "Kinori",
    "license": "Public domain"
  },
  "way/245803149": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/National_Museum_of_Japanese_History_2008.jpg/960px-National_Museum_of_Japanese_History_2008.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/National_Museum_of_Japanese_History_2008.jpg/250px-National_Museum_of_Japanese_History_2008.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 338,
    "page": "https://commons.wikimedia.org/wiki/File:National_Museum_of_Japanese_History_2008.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/245803721": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/%E9%96%A2%E5%AE%BF%E5%9F%8E_-_panoramio_%28cropped%29.jpg/960px-%E9%96%A2%E5%AE%BF%E5%9F%8E_-_panoramio_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/%E9%96%A2%E5%AE%BF%E5%9F%8E_-_panoramio_%28cropped%29.jpg/250px-%E9%96%A2%E5%AE%BF%E5%9F%8E_-_panoramio_%28cropped%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 443,
    "page": "https://commons.wikimedia.org/wiki/File:%E9%96%A2%E5%AE%BF%E5%9F%8E_-_panoramio_(cropped).jpg",
    "author": "Yoshio Kohara",
    "license": "CC BY 3.0"
  },
  "way/245985636": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Suzuki_Bokushi_Memorial_Hall.JPG/960px-Suzuki_Bokushi_Memorial_Hall.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Suzuki_Bokushi_Memorial_Hall.JPG/250px-Suzuki_Bokushi_Memorial_Hall.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Suzuki_Bokushi_Memorial_Hall.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "way/246449709": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Suwa_city_musium_%2C_%E8%AB%8F%E8%A8%AA%E5%B8%82%E5%8D%9A%E7%89%A9%E9%A4%A8_-_panoramio.jpg/960px-Suwa_city_musium_%2C_%E8%AB%8F%E8%A8%AA%E5%B8%82%E5%8D%9A%E7%89%A9%E9%A4%A8_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/13/Suwa_city_musium_%2C_%E8%AB%8F%E8%A8%AA%E5%B8%82%E5%8D%9A%E7%89%A9%E9%A4%A8_-_panoramio.jpg/250px-Suwa_city_musium_%2C_%E8%AB%8F%E8%A8%AA%E5%B8%82%E5%8D%9A%E7%89%A9%E9%A4%A8_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Suwa_city_musium_,_%E8%AB%8F%E8%A8%AA%E5%B8%82%E5%8D%9A%E7%89%A9%E9%A4%A8_-_panoramio.jpg",
    "author": "z tanuki",
    "license": "CC BY 3.0"
  },
  "way/247172485": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Liniatetsudoukan.JPG/960px-Liniatetsudoukan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Liniatetsudoukan.JPG/250px-Liniatetsudoukan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Liniatetsudoukan.JPG",
    "author": "Bariston",
    "license": "CC BY-SA 4.0"
  },
  "way/248451390": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Panda_Adventure_World_Shirahama.JPG/960px-Panda_Adventure_World_Shirahama.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Panda_Adventure_World_Shirahama.JPG/250px-Panda_Adventure_World_Shirahama.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Panda_Adventure_World_Shirahama.JPG",
    "author": "No machine-readable author provided. Krisgrotius assumed (b…",
    "license": "Public domain"
  },
  "way/249498496": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Bunkyo_Rikugien_Panoramic_View_In_Late_Autumn_1.JPG/960px-Bunkyo_Rikugien_Panoramic_View_In_Late_Autumn_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Bunkyo_Rikugien_Panoramic_View_In_Late_Autumn_1.JPG/250px-Bunkyo_Rikugien_Panoramic_View_In_Late_Autumn_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Bunkyo_Rikugien_Panoramic_View_In_Late_Autumn_1.JPG",
    "author": "京浜にけ",
    "license": "CC BY-SA 3.0"
  },
  "way/260879631": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Hakodate_Museum_of_Art_Hokkaido_Japan04s3.jpg/960px-Hakodate_Museum_of_Art_Hokkaido_Japan04s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Hakodate_Museum_of_Art_Hokkaido_Japan04s3.jpg/250px-Hakodate_Museum_of_Art_Hokkaido_Japan04s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Hakodate_Museum_of_Art_Hokkaido_Japan04s3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/262669640": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/c/c7/Arima_toys_%26_automata_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Arima_toys_%26_automata_museum.jpg/250px-Arima_toys_%26_automata_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Arima_toys_%26_automata_museum.jpg",
    "author": "Tamago915",
    "license": "CC BY-SA 4.0"
  },
  "way/262794946": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/%E3%81%AA%E3%81%B0%E3%81%AA%E3%81%AE%E9%87%8C_%E4%B8%89%E9%87%8D%E7%9C%8C%E6%A1%91%E5%90%8D%E5%B8%82%E9%95%B7%E5%B3%B6%E7%94%BA_%284038094192%29.jpg/960px-%E3%81%AA%E3%81%B0%E3%81%AA%E3%81%AE%E9%87%8C_%E4%B8%89%E9%87%8D%E7%9C%8C%E6%A1%91%E5%90%8D%E5%B8%82%E9%95%B7%E5%B3%B6%E7%94%BA_%284038094192%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/%E3%81%AA%E3%81%B0%E3%81%AA%E3%81%AE%E9%87%8C_%E4%B8%89%E9%87%8D%E7%9C%8C%E6%A1%91%E5%90%8D%E5%B8%82%E9%95%B7%E5%B3%B6%E7%94%BA_%284038094192%29.jpg/250px-%E3%81%AA%E3%81%B0%E3%81%AA%E3%81%AE%E9%87%8C_%E4%B8%89%E9%87%8D%E7%9C%8C%E6%A1%91%E5%90%8D%E5%B8%82%E9%95%B7%E5%B3%B6%E7%94%BA_%284038094192%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E3%81%AA%E3%81%B0%E3%81%AA%E3%81%AE%E9%87%8C_%E4%B8%89%E9%87%8D%E7%9C%8C%E6%A1%91%E5%90%8D%E5%B8%82%E9%95%B7%E5%B3%B6%E7%94%BA_(4038094192).jpg",
    "author": "Jean-Marc Bolfing",
    "license": "CC BY-SA 2.0"
  },
  "way/263330850": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Nintendo_Museum_Entrance.jpg/960px-Nintendo_Museum_Entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Nintendo_Museum_Entrance.jpg/250px-Nintendo_Museum_Entrance.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 380,
    "page": "https://commons.wikimedia.org/wiki/File:Nintendo_Museum_Entrance.jpg",
    "author": "Nagomijirap",
    "license": "CC BY-SA 4.0"
  },
  "way/264972826": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/990michinoku_folk_village3200.jpg/960px-990michinoku_folk_village3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/29/990michinoku_folk_village3200.jpg/250px-990michinoku_folk_village3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:990michinoku_folk_village3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/265197423": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/131012_Hokkaido_Obihiro_Museum_of_Art01s3.jpg/960px-131012_Hokkaido_Obihiro_Museum_of_Art01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/131012_Hokkaido_Obihiro_Museum_of_Art01s3.jpg/250px-131012_Hokkaido_Obihiro_Museum_of_Art01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:131012_Hokkaido_Obihiro_Museum_of_Art01s3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/273290495": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Library_and_Museum_in_Kurashiki.jpg/960px-Library_and_Museum_in_Kurashiki.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/97/Library_and_Museum_in_Kurashiki.jpg/250px-Library_and_Museum_in_Kurashiki.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Library_and_Museum_in_Kurashiki.jpg",
    "author": "Phronimoi",
    "license": "CC BY-SA 3.0"
  },
  "way/273291130": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Kurashiki_City_Art_Museam.JPG/960px-Kurashiki_City_Art_Museam.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Kurashiki_City_Art_Museam.JPG/250px-Kurashiki_City_Art_Museam.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kurashiki_City_Art_Museam.JPG",
    "author": "Tatushin",
    "license": "CC BY-SA 3.0"
  },
  "way/27620248": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3c/Komazawa_olympic_park.jpg/960px-Komazawa_olympic_park.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3c/Komazawa_olympic_park.jpg/250px-Komazawa_olympic_park.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Komazawa_olympic_park.jpg",
    "author": "Wikimedia Commons",
    "license": "CC BY-SA 3.0"
  },
  "way/278008246": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Himeji-central-park-entrance.JPG/960px-Himeji-central-park-entrance.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Himeji-central-park-entrance.JPG/250px-Himeji-central-park-entrance.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Himeji-central-park-entrance.JPG",
    "author": "Rsa",
    "license": "CC BY-SA 3.0"
  },
  "way/279961174": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/Kyoto_Aquarium_in_2013-5-2_No%2C27.JPG/960px-Kyoto_Aquarium_in_2013-5-2_No%2C27.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/Kyoto_Aquarium_in_2013-5-2_No%2C27.JPG/250px-Kyoto_Aquarium_in_2013-5-2_No%2C27.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kyoto_Aquarium_in_2013-5-2_No,27.JPG",
    "author": "Mti",
    "license": "CC BY-SA 3.0"
  },
  "way/282687573": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Kobe_oji_zoo_2009_April_01.jpg/960px-Kobe_oji_zoo_2009_April_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/Kobe_oji_zoo_2009_April_01.jpg/250px-Kobe_oji_zoo_2009_April_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Kobe_oji_zoo_2009_April_01.jpg",
    "author": "Corpse Reviver",
    "license": "CC BY-SA 3.0"
  },
  "way/28328111": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Sanrio_Puroland.jpg/960px-Sanrio_Puroland.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Sanrio_Puroland.jpg/250px-Sanrio_Puroland.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 461,
    "page": "https://commons.wikimedia.org/wiki/File:Sanrio_Puroland.jpg",
    "author": "Kakidai",
    "license": "CC BY-SA 4.0"
  },
  "way/288269147": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Tokyo_Skytree_2023.jpg/960px-Tokyo_Skytree_2023.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/64/Tokyo_Skytree_2023.jpg/250px-Tokyo_Skytree_2023.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 1138,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_Skytree_2023.jpg",
    "author": "Akonnchiroll",
    "license": "CC0"
  },
  "way/290375264": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/Kyoto_Railway_Museum%2C_enkei.jpg/960px-Kyoto_Railway_Museum%2C_enkei.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/Kyoto_Railway_Museum%2C_enkei.jpg/250px-Kyoto_Railway_Museum%2C_enkei.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Kyoto_Railway_Museum,_enkei.jpg",
    "author": "Saigen Jiro",
    "license": "CC0"
  },
  "way/292288984": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Saitama-rekimin2006_0715.jpg/960px-Saitama-rekimin2006_0715.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/12/Saitama-rekimin2006_0715.jpg/250px-Saitama-rekimin2006_0715.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Saitama-rekimin2006_0715.jpg",
    "author": "Dddeco at Japanese Wikipedia",
    "license": "CC BY-SA 3.0"
  },
  "way/293479515": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/Shirase_Antaractic_Expedition_Memorial_Museum_20190420a.jpg/960px-Shirase_Antaractic_Expedition_Memorial_Museum_20190420a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/Shirase_Antaractic_Expedition_Memorial_Museum_20190420a.jpg/250px-Shirase_Antaractic_Expedition_Memorial_Museum_20190420a.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Shirase_Antaractic_Expedition_Memorial_Museum_20190420a.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/293480826": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6d/Children%27s_Ferrite_and_Science_Museum.jpg/960px-Children%27s_Ferrite_and_Science_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6d/Children%27s_Ferrite_and_Science_Museum.jpg/250px-Children%27s_Ferrite_and_Science_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Children%27s_Ferrite_and_Science_Museum.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/293606115": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Oga_Aquarium_20210618.jpg/960px-Oga_Aquarium_20210618.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Oga_Aquarium_20210618.jpg/250px-Oga_Aquarium_20210618.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Oga_Aquarium_20210618.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/296883655": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Kagoshima_City_Hirakawa_Zoological_Park_2.JPG/960px-Kagoshima_City_Hirakawa_Zoological_Park_2.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Kagoshima_City_Hirakawa_Zoological_Park_2.JPG/250px-Kagoshima_City_Hirakawa_Zoological_Park_2.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kagoshima_City_Hirakawa_Zoological_Park_2.JPG",
    "author": "Sakoppi",
    "license": "CC BY 3.0"
  },
  "way/299654325": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Matsue_castle01bs4592.jpg/960px-Matsue_castle01bs4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Matsue_castle01bs4592.jpg/250px-Matsue_castle01bs4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Matsue_castle01bs4592.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/300077872": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Matsumoto_Castle05s5s4592.jpg/960px-Matsumoto_Castle05s5s4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Matsumoto_Castle05s5s4592.jpg/250px-Matsumoto_Castle05s5s4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Matsumoto_Castle05s5s4592.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/302852226": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/120204_Old_Sharp_House_in_Kobe_Japan01s5.jpg/960px-120204_Old_Sharp_House_in_Kobe_Japan01s5.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/120204_Old_Sharp_House_in_Kobe_Japan01s5.jpg/250px-120204_Old_Sharp_House_in_Kobe_Japan01s5.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:120204_Old_Sharp_House_in_Kobe_Japan01s5.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/304383999": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Kagoshima_Prefectural_Museum_ac_%281%29.jpg/960px-Kagoshima_Prefectural_Museum_ac_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Kagoshima_Prefectural_Museum_ac_%281%29.jpg/250px-Kagoshima_Prefectural_Museum_ac_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Kagoshima_Prefectural_Museum_ac_(1).jpg",
    "author": "Asturio Cantabrio",
    "license": "CC BY-SA 4.0"
  },
  "way/305498467": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Kanazawa_Phonograph_Museum_02.jpg/960px-Kanazawa_Phonograph_Museum_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Kanazawa_Phonograph_Museum_02.jpg/250px-Kanazawa_Phonograph_Museum_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Kanazawa_Phonograph_Museum_02.jpg",
    "author": "金沢市",
    "license": "CC BY 2.1 jp"
  },
  "way/306116935": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Mitsubishi_Ichigokan_Museum.JPG/960px-Mitsubishi_Ichigokan_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Mitsubishi_Ichigokan_Museum.JPG/250px-Mitsubishi_Ichigokan_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Mitsubishi_Ichigokan_Museum.JPG",
    "author": "Wish.F",
    "license": "CC BY 3.0"
  },
  "way/30614323": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/f/f5/The_Railway_Museum_Park_Zone_20071014_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f5/The_Railway_Museum_Park_Zone_20071014_%281%29.jpg/250px-The_Railway_Museum_Park_Zone_20071014_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:The_Railway_Museum_Park_Zone_20071014_(1).jpg",
    "author": "Lover of Romance",
    "license": "CC BY-SA 3.0"
  },
  "way/306637188": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Kushiro-City-Zoo.JPG/960px-Kushiro-City-Zoo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Kushiro-City-Zoo.JPG/250px-Kushiro-City-Zoo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Kushiro-City-Zoo.JPG",
    "author": "Uruya",
    "license": "CC BY-SA 3.0"
  },
  "way/311114658": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/53/Ferris_wheel_in_Tobu_Zoo_Park_001.jpg/960px-Ferris_wheel_in_Tobu_Zoo_Park_001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/53/Ferris_wheel_in_Tobu_Zoo_Park_001.jpg/250px-Ferris_wheel_in_Tobu_Zoo_Park_001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:Ferris_wheel_in_Tobu_Zoo_Park_001.jpg",
    "author": "Ocdp",
    "license": "CC0"
  },
  "way/311853815": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Tokushima_bungakushodo01n3872.jpg/960px-Tokushima_bungakushodo01n3872.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ac/Tokushima_bungakushodo01n3872.jpg/250px-Tokushima_bungakushodo01n3872.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Tokushima_bungakushodo01n3872.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/312734386": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/%E7%94%B0%E4%B8%AD%E5%85%89%E9%A1%95%E9%82%B8.jpg/960px-%E7%94%B0%E4%B8%AD%E5%85%89%E9%A1%95%E9%82%B8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d0/%E7%94%B0%E4%B8%AD%E5%85%89%E9%A1%95%E9%82%B8.jpg/250px-%E7%94%B0%E4%B8%AD%E5%85%89%E9%A1%95%E9%82%B8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E7%94%B0%E4%B8%AD%E5%85%89%E9%A1%95%E9%82%B8.jpg",
    "author": "Felice Beato II",
    "license": "CC BY-SA 3.0"
  },
  "way/313782668": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Tomioka_Silk_Mill_East_Cocoon_Warehouse05.jpg/960px-Tomioka_Silk_Mill_East_Cocoon_Warehouse05.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2a/Tomioka_Silk_Mill_East_Cocoon_Warehouse05.jpg/250px-Tomioka_Silk_Mill_East_Cocoon_Warehouse05.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tomioka_Silk_Mill_East_Cocoon_Warehouse05.jpg",
    "author": "Hasec",
    "license": "Public domain"
  },
  "way/314206942": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Yokohama_Hakkeijima_Sea_Paradise.jpg/960px-Yokohama_Hakkeijima_Sea_Paradise.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/84/Yokohama_Hakkeijima_Sea_Paradise.jpg/250px-Yokohama_Hakkeijima_Sea_Paradise.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Yokohama_Hakkeijima_Sea_Paradise.jpg",
    "author": "Sidecoast",
    "license": "Public domain"
  },
  "way/314446153": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/%E4%BA%AC%E9%83%BD%E5%9B%BD%E9%9A%9B%E3%83%9E%E3%83%B3%E3%82%AC%E3%83%9F%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%A0.jpg/960px-%E4%BA%AC%E9%83%BD%E5%9B%BD%E9%9A%9B%E3%83%9E%E3%83%B3%E3%82%AC%E3%83%9F%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%A0.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/75/%E4%BA%AC%E9%83%BD%E5%9B%BD%E9%9A%9B%E3%83%9E%E3%83%B3%E3%82%AC%E3%83%9F%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%A0.jpg/250px-%E4%BA%AC%E9%83%BD%E5%9B%BD%E9%9A%9B%E3%83%9E%E3%83%B3%E3%82%AC%E3%83%9F%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%A0.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 376,
    "page": "https://commons.wikimedia.org/wiki/File:%E4%BA%AC%E9%83%BD%E5%9B%BD%E9%9A%9B%E3%83%9E%E3%83%B3%E3%82%AC%E3%83%9F%E3%83%A5%E3%83%BC%E3%82%B8%E3%82%A2%E3%83%A0.jpg",
    "author": "ja:利用者:珈琲ルンバ",
    "license": "CC BY-SA 3.0"
  },
  "way/317465585": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Lafcadio_Hearn_Memorial_Hall02st3200.jpg/960px-Lafcadio_Hearn_Memorial_Hall02st3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7a/Lafcadio_Hearn_Memorial_Hall02st3200.jpg/250px-Lafcadio_Hearn_Memorial_Hall02st3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Lafcadio_Hearn_Memorial_Hall02st3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/317465587": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Shiominawate_Matsue05s4592.jpg/960px-Shiominawate_Matsue05s4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Shiominawate_Matsue05s4592.jpg/250px-Shiominawate_Matsue05s4592.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Shiominawate_Matsue05s4592.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/31843043": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/260214_Kyoto_National_Museum_Kyoto_Japan04bs4.jpg/960px-260214_Kyoto_National_Museum_Kyoto_Japan04bs4.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/260214_Kyoto_National_Museum_Kyoto_Japan04bs4.jpg/250px-260214_Kyoto_National_Museum_Kyoto_Japan04bs4.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:260214_Kyoto_National_Museum_Kyoto_Japan04bs4.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "way/319185032": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Fukuda_art_museum.jpg/960px-Fukuda_art_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e0/Fukuda_art_museum.jpg/250px-Fukuda_art_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Fukuda_art_museum.jpg",
    "author": "運動会プロテインパワー",
    "license": "CC BY-SA 4.0"
  },
  "way/319185081": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Saga_Arashiyama_Museum_of_Arts_and_Culture.jpg/960px-Saga_Arashiyama_Museum_of_Arts_and_Culture.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Saga_Arashiyama_Museum_of_Arts_and_Culture.jpg/250px-Saga_Arashiyama_Museum_of_Arts_and_Culture.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Saga_Arashiyama_Museum_of_Arts_and_Culture.jpg",
    "author": "Vanbasten 23",
    "license": "CC BY-SA 3.0"
  },
  "way/320467182": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/%E7%A5%9E%E6%88%B8%E9%A0%88%E7%A3%A8%E3%82%B7%E3%83%BC%E3%83%AF%E3%83%BC%E3%83%AB%E3%83%89_%E3%82%B7%E3%83%A3%E3%83%81%E3%81%AE%E3%83%A2%E3%83%8B%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88.jpg/960px-%E7%A5%9E%E6%88%B8%E9%A0%88%E7%A3%A8%E3%82%B7%E3%83%BC%E3%83%AF%E3%83%BC%E3%83%AB%E3%83%89_%E3%82%B7%E3%83%A3%E3%83%81%E3%81%AE%E3%83%A2%E3%83%8B%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/%E7%A5%9E%E6%88%B8%E9%A0%88%E7%A3%A8%E3%82%B7%E3%83%BC%E3%83%AF%E3%83%BC%E3%83%AB%E3%83%89_%E3%82%B7%E3%83%A3%E3%83%81%E3%81%AE%E3%83%A2%E3%83%8B%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88.jpg/250px-%E7%A5%9E%E6%88%B8%E9%A0%88%E7%A3%A8%E3%82%B7%E3%83%BC%E3%83%AF%E3%83%BC%E3%83%AB%E3%83%89_%E3%82%B7%E3%83%A3%E3%83%81%E3%81%AE%E3%83%A2%E3%83%8B%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 484,
    "page": "https://commons.wikimedia.org/wiki/File:%E7%A5%9E%E6%88%B8%E9%A0%88%E7%A3%A8%E3%82%B7%E3%83%BC%E3%83%AF%E3%83%BC%E3%83%AB%E3%83%89_%E3%82%B7%E3%83%A3%E3%83%81%E3%81%AE%E3%83%A2%E3%83%8B%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88.jpg",
    "author": "Haiskawa",
    "license": "CC BY 4.0"
  },
  "way/328162162": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Sega_Joypolis_Odaiba.jpg/960px-Sega_Joypolis_Odaiba.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Sega_Joypolis_Odaiba.jpg/250px-Sega_Joypolis_Odaiba.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Sega_Joypolis_Odaiba.jpg",
    "author": "Fallschirmjäger",
    "license": "CC BY-SA 3.0"
  },
  "way/328363391": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/%E9%87%91%E6%B2%A2%E5%B8%82%E7%AB%8B%E4%B8%AD%E6%9D%91%E8%A8%98%E5%BF%B5%E7%BE%8E%E8%A1%93%E9%A4%A8002.jpg/960px-%E9%87%91%E6%B2%A2%E5%B8%82%E7%AB%8B%E4%B8%AD%E6%9D%91%E8%A8%98%E5%BF%B5%E7%BE%8E%E8%A1%93%E9%A4%A8002.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f4/%E9%87%91%E6%B2%A2%E5%B8%82%E7%AB%8B%E4%B8%AD%E6%9D%91%E8%A8%98%E5%BF%B5%E7%BE%8E%E8%A1%93%E9%A4%A8002.jpg/250px-%E9%87%91%E6%B2%A2%E5%B8%82%E7%AB%8B%E4%B8%AD%E6%9D%91%E8%A8%98%E5%BF%B5%E7%BE%8E%E8%A1%93%E9%A4%A8002.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:%E9%87%91%E6%B2%A2%E5%B8%82%E7%AB%8B%E4%B8%AD%E6%9D%91%E8%A8%98%E5%BF%B5%E7%BE%8E%E8%A1%93%E9%A4%A8002.jpg",
    "author": "金沢市",
    "license": "CC BY 4.0"
  },
  "way/33078986": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Kyu-Furukawa_Tei_%28House%292.jpg/960px-Kyu-Furukawa_Tei_%28House%292.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Kyu-Furukawa_Tei_%28House%292.jpg/250px-Kyu-Furukawa_Tei_%28House%292.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 510,
    "page": "https://commons.wikimedia.org/wiki/File:Kyu-Furukawa_Tei_(House)2.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/331469241": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/NIIGATA_SCIENCE_MUSEUM.JPG/960px-NIIGATA_SCIENCE_MUSEUM.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/55/NIIGATA_SCIENCE_MUSEUM.JPG/250px-NIIGATA_SCIENCE_MUSEUM.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:NIIGATA_SCIENCE_MUSEUM.JPG",
    "author": "もけけんぬ",
    "license": "CC BY-SA 3.0"
  },
  "way/334122280": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Kita_Ward_Asukayama_Museum.jpg/960px-Kita_Ward_Asukayama_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/37/Kita_Ward_Asukayama_Museum.jpg/250px-Kita_Ward_Asukayama_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kita_Ward_Asukayama_Museum.jpg",
    "author": "Suikotei",
    "license": "CC BY-SA 4.0"
  },
  "way/334122306": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/%E6%B8%8B%E6%B2%A2%E5%8F%B2%E6%96%99%E9%A4%A8.jpg/960px-%E6%B8%8B%E6%B2%A2%E5%8F%B2%E6%96%99%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/%E6%B8%8B%E6%B2%A2%E5%8F%B2%E6%96%99%E9%A4%A8.jpg/250px-%E6%B8%8B%E6%B2%A2%E5%8F%B2%E6%96%99%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E6%B8%8B%E6%B2%A2%E5%8F%B2%E6%96%99%E9%A4%A8.jpg",
    "author": "Syced",
    "license": "CC0"
  },
  "way/334122319": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Paper_Museum.jpg/960px-Paper_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Paper_Museum.jpg/250px-Paper_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Paper_Museum.jpg",
    "author": "Suikotei",
    "license": "CC BY-SA 4.0"
  },
  "way/33439660": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Tokyo_National_Museum%2C_Honkan_2010.jpg/960px-Tokyo_National_Museum%2C_Honkan_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a5/Tokyo_National_Museum%2C_Honkan_2010.jpg/250px-Tokyo_National_Museum%2C_Honkan_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_National_Museum,_Honkan_2010.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/33440458": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Tokyo_metropolitan_art_museum01_1920.jpg/960px-Tokyo_metropolitan_art_museum01_1920.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Tokyo_metropolitan_art_museum01_1920.jpg/250px-Tokyo_metropolitan_art_museum01_1920.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_metropolitan_art_museum01_1920.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/336641107": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Kiyomizu-dera%2C_Kyoto%2C_November_2016_-02.jpg/960px-Kiyomizu-dera%2C_Kyoto%2C_November_2016_-02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/Kiyomizu-dera%2C_Kyoto%2C_November_2016_-02.jpg/250px-Kiyomizu-dera%2C_Kyoto%2C_November_2016_-02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 423,
    "page": "https://commons.wikimedia.org/wiki/File:Kiyomizu-dera,_Kyoto,_November_2016_-02.jpg",
    "author": "Martin Falbisoner",
    "license": "CC BY-SA 4.0"
  },
  "way/340565091": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Fuchu.no.mori.kouen_02.jpg/960px-Fuchu.no.mori.kouen_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Fuchu.no.mori.kouen_02.jpg/250px-Fuchu.no.mori.kouen_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Fuchu.no.mori.kouen_02.jpg",
    "author": "Fuchu",
    "license": "CC BY-SA 4.0"
  },
  "way/344633922": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Fukui_City_History_Museum01nt3200.jpg/960px-Fukui_City_History_Museum01nt3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Fukui_City_History_Museum01nt3200.jpg/250px-Fukui_City_History_Museum01nt3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Fukui_City_History_Museum01nt3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/345490247": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Yagiyama_BenyLand_2022.jpg/960px-Yagiyama_BenyLand_2022.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ca/Yagiyama_BenyLand_2022.jpg/250px-Yagiyama_BenyLand_2022.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Yagiyama_BenyLand_2022.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/351038885": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Saito_Family_Summer_Villa_20131021-01.JPG/960px-Saito_Family_Summer_Villa_20131021-01.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Saito_Family_Summer_Villa_20131021-01.JPG/250px-Saito_Family_Summer_Villa_20131021-01.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Saito_Family_Summer_Villa_20131021-01.JPG",
    "author": "DAI-nk",
    "license": "CC BY-SA 3.0"
  },
  "way/353307002": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/Tokamachi_City_Museum.JPG/960px-Tokamachi_City_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/Tokamachi_City_Museum.JPG/250px-Tokamachi_City_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tokamachi_City_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "way/35548710": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Entrance_of_the_Edo-Tokyo_Open_Air_Architectural_Museum.jpg/960px-Entrance_of_the_Edo-Tokyo_Open_Air_Architectural_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/Entrance_of_the_Edo-Tokyo_Open_Air_Architectural_Museum.jpg/250px-Entrance_of_the_Edo-Tokyo_Open_Air_Architectural_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Entrance_of_the_Edo-Tokyo_Open_Air_Architectural_Museum.jpg",
    "author": "Fumiya Fujihara",
    "license": "CC BY 2.0"
  },
  "way/358434020": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Kanazawa-Shizen-Koen_Park_07.jpg/960px-Kanazawa-Shizen-Koen_Park_07.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f7/Kanazawa-Shizen-Koen_Park_07.jpg/250px-Kanazawa-Shizen-Koen_Park_07.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 481,
    "page": "https://commons.wikimedia.org/wiki/File:Kanazawa-Shizen-Koen_Park_07.jpg",
    "author": "Quercus acuta",
    "license": "CC0"
  },
  "way/360331880": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Borderless_Art_Museum_NO-MA_1.jpg/960px-Borderless_Art_Museum_NO-MA_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Borderless_Art_Museum_NO-MA_1.jpg/250px-Borderless_Art_Museum_NO-MA_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Borderless_Art_Museum_NO-MA_1.jpg",
    "author": "Mobnoboka",
    "license": "CC BY-SA 3.0"
  },
  "way/36213480": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Yokohama_Museum_of_Art_2009.jpg/960px-Yokohama_Museum_of_Art_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Yokohama_Museum_of_Art_2009.jpg/250px-Yokohama_Museum_of_Art_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 423,
    "page": "https://commons.wikimedia.org/wiki/File:Yokohama_Museum_of_Art_2009.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/363244224": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/%E5%BD%A6%E6%A0%B9%E5%9F%8E%E3%81%AE%E5%A4%A9%E5%AE%88%E9%96%A3.jpg/960px-%E5%BD%A6%E6%A0%B9%E5%9F%8E%E3%81%AE%E5%A4%A9%E5%AE%88%E9%96%A3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cf/%E5%BD%A6%E6%A0%B9%E5%9F%8E%E3%81%AE%E5%A4%A9%E5%AE%88%E9%96%A3.jpg/250px-%E5%BD%A6%E6%A0%B9%E5%9F%8E%E3%81%AE%E5%A4%A9%E5%AE%88%E9%96%A3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 736,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%BD%A6%E6%A0%B9%E5%9F%8E%E3%81%AE%E5%A4%A9%E5%AE%88%E9%96%A3.jpg",
    "author": "高菜明太",
    "license": "CC BY-SA 4.0"
  },
  "way/363563168": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/Okayama_Castle_02.jpg/960px-Okayama_Castle_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/36/Okayama_Castle_02.jpg/250px-Okayama_Castle_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:Okayama_Castle_02.jpg",
    "author": "by Reggaeman",
    "license": "CC BY-SA 3.0"
  },
  "way/371833338": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/140621_Yokoo_Tadanori_Museum_of_Contemporary_Art_Kobe_Japan01s5.jpg/960px-140621_Yokoo_Tadanori_Museum_of_Contemporary_Art_Kobe_Japan01s5.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ea/140621_Yokoo_Tadanori_Museum_of_Contemporary_Art_Kobe_Japan01s5.jpg/250px-140621_Yokoo_Tadanori_Museum_of_Contemporary_Art_Kobe_Japan01s5.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:140621_Yokoo_Tadanori_Museum_of_Contemporary_Art_Kobe_Japan01s5.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/372572644": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Eisei_Bunko.jpg/960px-Eisei_Bunko.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Eisei_Bunko.jpg/250px-Eisei_Bunko.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 854,
    "page": "https://commons.wikimedia.org/wiki/File:Eisei_Bunko.jpg",
    "author": "Fraxinus2",
    "license": "CC BY-SA 3.0"
  },
  "way/375062710": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/9/9f/Kumamotojo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Kumamotojo.jpg/250px-Kumamotojo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kumamotojo.jpg",
    "author": "Birdman at Japanese Wikipedia",
    "license": "CC BY-SA 3.0"
  },
  "way/378128429": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/%E6%B2%96%E7%B8%84%E7%BE%8E%E3%82%89%E6%B5%B7%E6%B0%B4%E6%97%8F%E9%A4%A8%EF%BC%BF%E5%A4%A7.jpg/960px-%E6%B2%96%E7%B8%84%E7%BE%8E%E3%82%89%E6%B5%B7%E6%B0%B4%E6%97%8F%E9%A4%A8%EF%BC%BF%E5%A4%A7.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/17/%E6%B2%96%E7%B8%84%E7%BE%8E%E3%82%89%E6%B5%B7%E6%B0%B4%E6%97%8F%E9%A4%A8%EF%BC%BF%E5%A4%A7.jpg/250px-%E6%B2%96%E7%B8%84%E7%BE%8E%E3%82%89%E6%B5%B7%E6%B0%B4%E6%97%8F%E9%A4%A8%EF%BC%BF%E5%A4%A7.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 449,
    "page": "https://commons.wikimedia.org/wiki/File:%E6%B2%96%E7%B8%84%E7%BE%8E%E3%82%89%E6%B5%B7%E6%B0%B4%E6%97%8F%E9%A4%A8%EF%BC%BF%E5%A4%A7.jpg",
    "author": "sinnosuke uchida",
    "license": "CC BY-SA 3.0"
  },
  "way/379038541": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Michinoeki_nishinasuno.jpg/960px-Michinoeki_nishinasuno.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Michinoeki_nishinasuno.jpg/250px-Michinoeki_nishinasuno.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Michinoeki_nishinasuno.jpg",
    "author": "Filler",
    "license": "CC BY-SA 3.0"
  },
  "way/382141759": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Tokyo_budokan.jpg/960px-Tokyo_budokan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/56/Tokyo_budokan.jpg/250px-Tokyo_budokan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tokyo_budokan.jpg",
    "author": "Archs",
    "license": "CC BY-SA 3.0"
  },
  "way/382222852": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Tsukuba_Expo_Center02.jpg/960px-Tsukuba_Expo_Center02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/72/Tsukuba_Expo_Center02.jpg/250px-Tsukuba_Expo_Center02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tsukuba_Expo_Center02.jpg",
    "author": "On-chan",
    "license": "CC BY-SA 3.0"
  },
  "way/388180518": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/191103_Pola_Museum_of_Art_Hakone_Japan02s3.jpg/960px-191103_Pola_Museum_of_Art_Hakone_Japan02s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/191103_Pola_Museum_of_Art_Hakone_Japan02s3.jpg/250px-191103_Pola_Museum_of_Art_Hakone_Japan02s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:191103_Pola_Museum_of_Art_Hakone_Japan02s3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/388388683": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Nixe_Castle_of_Noboribetsu_Marine_Park_NIXE_20260822b.jpg/960px-Nixe_Castle_of_Noboribetsu_Marine_Park_NIXE_20260822b.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/Nixe_Castle_of_Noboribetsu_Marine_Park_NIXE_20260822b.jpg/250px-Nixe_Castle_of_Noboribetsu_Marine_Park_NIXE_20260822b.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Nixe_Castle_of_Noboribetsu_Marine_Park_NIXE_20260822b.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/392794838": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Toysaka_Museum_001_April2020.jpg/960px-Toysaka_Museum_001_April2020.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e4/Toysaka_Museum_001_April2020.jpg/250px-Toysaka_Museum_001_April2020.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Toysaka_Museum_001_April2020.jpg",
    "author": "Drph17",
    "license": "CC BY-SA 4.0"
  },
  "way/400583082": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Noichi_zoo.jpg/960px-Noichi_zoo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/90/Noichi_zoo.jpg/250px-Noichi_zoo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 411,
    "page": "https://commons.wikimedia.org/wiki/File:Noichi_zoo.jpg",
    "author": "Shoichi Masuhara さん",
    "license": "CC BY 2.0"
  },
  "way/410789167": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/130713_Hokkaido_Museum_of_Northern_Peoples_Abashiri_Hokkaido_Japan02s3.jpg/960px-130713_Hokkaido_Museum_of_Northern_Peoples_Abashiri_Hokkaido_Japan02s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d6/130713_Hokkaido_Museum_of_Northern_Peoples_Abashiri_Hokkaido_Japan02s3.jpg/250px-130713_Hokkaido_Museum_of_Northern_Peoples_Abashiri_Hokkaido_Japan02s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:130713_Hokkaido_Museum_of_Northern_Peoples_Abashiri_Hokkaido_Japan02s3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/413140682": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/ShimaneMuseumOfAncientIzumo_02.jpg/960px-ShimaneMuseumOfAncientIzumo_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/ShimaneMuseumOfAncientIzumo_02.jpg/250px-ShimaneMuseumOfAncientIzumo_02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:ShimaneMuseumOfAncientIzumo_02.jpg",
    "author": "micra",
    "license": "CC BY-SA 3.0"
  },
  "way/415677361": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/27/Mizuki_Shigeru_Road_-01.jpg/960px-Mizuki_Shigeru_Road_-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/27/Mizuki_Shigeru_Road_-01.jpg/250px-Mizuki_Shigeru_Road_-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Mizuki_Shigeru_Road_-01.jpg",
    "author": "Aimaimyi",
    "license": "CC BY-SA 3.0"
  },
  "way/416524885": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Aqua_World.jpg/960px-Aqua_World.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Aqua_World.jpg/250px-Aqua_World.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 446,
    "page": "https://commons.wikimedia.org/wiki/File:Aqua_World.jpg",
    "author": "Jennie Kondo (Jennie Valdivieso Kondo - Grialte)",
    "license": "CC BY-SA 3.0"
  },
  "way/420436751": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Niigata_City_Art_Museum.jpg/960px-Niigata_City_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9c/Niigata_City_Art_Museum.jpg/250px-Niigata_City_Art_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Niigata_City_Art_Museum.jpg",
    "author": "Kotobukizaemon",
    "license": "CC BY-SA 3.0"
  },
  "way/428283830": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Gosho_Aoyama_Manga_Factory.jpg/960px-Gosho_Aoyama_Manga_Factory.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Gosho_Aoyama_Manga_Factory.jpg/250px-Gosho_Aoyama_Manga_Factory.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 441,
    "page": "https://commons.wikimedia.org/wiki/File:Gosho_Aoyama_Manga_Factory.jpg",
    "author": "Flow in edgewise",
    "license": "CC BY 3.0"
  },
  "way/435082657": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Miraikan.jpg/960px-Miraikan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/ff/Miraikan.jpg/250px-Miraikan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Miraikan.jpg",
    "author": "Jason Ruck",
    "license": "Public domain"
  },
  "way/436975530": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/170505_Views_of_Fujikyu_Highland_from_Tenjoyama_Park_Fujikawaguchiko_Yamanashi_pref_Japan01s3.jpg/960px-170505_Views_of_Fujikyu_Highland_from_Tenjoyama_Park_Fujikawaguchiko_Yamanashi_pref_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/170505_Views_of_Fujikyu_Highland_from_Tenjoyama_Park_Fujikawaguchiko_Yamanashi_pref_Japan01s3.jpg/250px-170505_Views_of_Fujikyu_Highland_from_Tenjoyama_Park_Fujikawaguchiko_Yamanashi_pref_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 213,
    "page": "https://commons.wikimedia.org/wiki/File:170505_Views_of_Fujikyu_Highland_from_Tenjoyama_Park_Fujikawaguchiko_Yamanashi_pref_Japan01s3.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "way/43837106": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Mukojima1.jpg/960px-Mukojima1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Mukojima1.jpg/250px-Mukojima1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Mukojima1.jpg",
    "author": "Irina Gelbukh",
    "license": "CC BY-SA 3.0"
  },
  "way/43898324": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/Science_Museum%2CTokyo.JPG/960px-Science_Museum%2CTokyo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/Science_Museum%2CTokyo.JPG/250px-Science_Museum%2CTokyo.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 486,
    "page": "https://commons.wikimedia.org/wiki/File:Science_Museum,Tokyo.JPG",
    "author": "Kakidai",
    "license": "CC BY-SA 3.0"
  },
  "way/43934324": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/National_Museum_of_Modern_Art_Tokyo.jpg/960px-National_Museum_of_Modern_Art_Tokyo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/National_Museum_of_Modern_Art_Tokyo.jpg/250px-National_Museum_of_Modern_Art_Tokyo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 372,
    "page": "https://commons.wikimedia.org/wiki/File:National_Museum_of_Modern_Art_Tokyo.jpg",
    "author": "Kakidai",
    "license": "CC BY-SA 4.0"
  },
  "way/444853841": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/2018_Sumida_Hokusai_Museum_2.jpg/960px-2018_Sumida_Hokusai_Museum_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/05/2018_Sumida_Hokusai_Museum_2.jpg/250px-2018_Sumida_Hokusai_Museum_2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 421,
    "page": "https://commons.wikimedia.org/wiki/File:2018_Sumida_Hokusai_Museum_2.jpg",
    "author": "Kakidai",
    "license": "CC BY-SA 4.0"
  },
  "way/449619613": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Niitsu_Railway_Museum_front.webp/960px-Niitsu_Railway_Museum_front.webp?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Niitsu_Railway_Museum_front.webp/250px-Niitsu_Railway_Museum_front.webp?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 482,
    "page": "https://commons.wikimedia.org/wiki/File:Niitsu_Railway_Museum_front.webp",
    "author": "Soren Bradley",
    "license": "CC BY 4.0"
  },
  "way/452425410": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Hokkaido_Museum.JPG/960px-Hokkaido_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Hokkaido_Museum.JPG/250px-Hokkaido_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Hokkaido_Museum.JPG",
    "author": "禁樹なずな",
    "license": "CC BY-SA 4.0"
  },
  "way/461361664": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Akita_Museum_of_Art_20180520.jpg/960px-Akita_Museum_of_Art_20180520.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e3/Akita_Museum_of_Art_20180520.jpg/250px-Akita_Museum_of_Art_20180520.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Akita_Museum_of_Art_20180520.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/462894544": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Osaka_Museum_of_Natural_History1.jpg/960px-Osaka_Museum_of_Natural_History1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Osaka_Museum_of_Natural_History1.jpg/250px-Osaka_Museum_of_Natural_History1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 476,
    "page": "https://commons.wikimedia.org/wiki/File:Osaka_Museum_of_Natural_History1.jpg",
    "author": "KENPEI",
    "license": "CC BY-SA 3.0"
  },
  "way/464916193": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/Okazaki_Mindscape_museum.JPG/960px-Okazaki_Mindscape_museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/Okazaki_Mindscape_museum.JPG/250px-Okazaki_Mindscape_museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Okazaki_Mindscape_museum.JPG",
    "author": "アラツク",
    "license": "CC BY-SA 4.0"
  },
  "way/465147705": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/%E6%96%B0%E6%BD%9F%E8%BF%91%E4%BB%A3%E7%BE%8E%E8%A1%93%E9%A4%A8.jpg/960px-%E6%96%B0%E6%BD%9F%E8%BF%91%E4%BB%A3%E7%BE%8E%E8%A1%93%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/%E6%96%B0%E6%BD%9F%E8%BF%91%E4%BB%A3%E7%BE%8E%E8%A1%93%E9%A4%A8.jpg/250px-%E6%96%B0%E6%BD%9F%E8%BF%91%E4%BB%A3%E7%BE%8E%E8%A1%93%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:%E6%96%B0%E6%BD%9F%E8%BF%91%E4%BB%A3%E7%BE%8E%E8%A1%93%E9%A4%A8.jpg",
    "author": "Ozaki baka",
    "license": "CC BY-SA 4.0"
  },
  "way/471883737": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Echigo_Hillside_Park_08.jpg/960px-Echigo_Hillside_Park_08.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/39/Echigo_Hillside_Park_08.jpg/250px-Echigo_Hillside_Park_08.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Echigo_Hillside_Park_08.jpg",
    "author": "uka0310",
    "license": "CC BY 2.0"
  },
  "way/476016290": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Kairaku-en%2C_Ibaraki_24.jpg/960px-Kairaku-en%2C_Ibaraki_24.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/Kairaku-en%2C_Ibaraki_24.jpg/250px-Kairaku-en%2C_Ibaraki_24.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Kairaku-en,_Ibaraki_24.jpg",
    "author": "Σ64",
    "license": "CC BY 4.0"
  },
  "way/477804152": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/250504_Asahi_beer_Oyamazaki_Villa_Museum_%C5%8Cyamazaki_Kyoto_pref_Japan01s3.jpg/960px-250504_Asahi_beer_Oyamazaki_Villa_Museum_%C5%8Cyamazaki_Kyoto_pref_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8f/250504_Asahi_beer_Oyamazaki_Villa_Museum_%C5%8Cyamazaki_Kyoto_pref_Japan01s3.jpg/250px-250504_Asahi_beer_Oyamazaki_Villa_Museum_%C5%8Cyamazaki_Kyoto_pref_Japan01s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:250504_Asahi_beer_Oyamazaki_Villa_Museum_%C5%8Cyamazaki_Kyoto_pref_Japan01s3.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "way/483993709": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Ikuo_Hirayama_Museum.jpg/960px-Ikuo_Hirayama_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/Ikuo_Hirayama_Museum.jpg/250px-Ikuo_Hirayama_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 422,
    "page": "https://commons.wikimedia.org/wiki/File:Ikuo_Hirayama_Museum.jpg",
    "author": "Oos",
    "license": "CC BY-SA 3.0"
  },
  "way/4848909": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Kyu_Shiba_Rikyu_En_Tokyo_04.jpg/960px-Kyu_Shiba_Rikyu_En_Tokyo_04.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2f/Kyu_Shiba_Rikyu_En_Tokyo_04.jpg/250px-Kyu_Shiba_Rikyu_En_Tokyo_04.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 445,
    "page": "https://commons.wikimedia.org/wiki/File:Kyu_Shiba_Rikyu_En_Tokyo_04.jpg",
    "author": "Wikimedia Commons",
    "license": "CC BY-SA 3.0"
  },
  "way/490918179": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/24/Takayama_Festival_Float_Exhibition_Hall_%2C_%E9%AB%98%E5%B1%B1%E7%A5%AD%E5%B1%8B%E5%8F%B0%E4%BC%9A%E9%A4%A8_-_panoramio.jpg/960px-Takayama_Festival_Float_Exhibition_Hall_%2C_%E9%AB%98%E5%B1%B1%E7%A5%AD%E5%B1%8B%E5%8F%B0%E4%BC%9A%E9%A4%A8_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/24/Takayama_Festival_Float_Exhibition_Hall_%2C_%E9%AB%98%E5%B1%B1%E7%A5%AD%E5%B1%8B%E5%8F%B0%E4%BC%9A%E9%A4%A8_-_panoramio.jpg/250px-Takayama_Festival_Float_Exhibition_Hall_%2C_%E9%AB%98%E5%B1%B1%E7%A5%AD%E5%B1%8B%E5%8F%B0%E4%BC%9A%E9%A4%A8_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 283,
    "page": "https://commons.wikimedia.org/wiki/File:Takayama_Festival_Float_Exhibition_Hall_,_%E9%AB%98%E5%B1%B1%E7%A5%AD%E5%B1%8B%E5%8F%B0%E4%BC%9A%E9%A4%A8_-_panoramio.jpg",
    "author": "z tanuki",
    "license": "CC BY 3.0"
  },
  "way/495130551": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Legoland_japan.jpg/960px-Legoland_japan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9f/Legoland_japan.jpg/250px-Legoland_japan.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Legoland_japan.jpg",
    "author": "Bariston",
    "license": "CC BY-SA 4.0"
  },
  "way/496673487": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/131123_Hyogo_Prefectural_Museum_of_Archaeology_Japan01bs3.jpg/960px-131123_Hyogo_Prefectural_Museum_of_Archaeology_Japan01bs3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d1/131123_Hyogo_Prefectural_Museum_of_Archaeology_Japan01bs3.jpg/250px-131123_Hyogo_Prefectural_Museum_of_Archaeology_Japan01bs3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:131123_Hyogo_Prefectural_Museum_of_Archaeology_Japan01bs3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/497399486": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Enakyo_wonderland.JPG/960px-Enakyo_wonderland.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Enakyo_wonderland.JPG/250px-Enakyo_wonderland.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 461,
    "page": "https://commons.wikimedia.org/wiki/File:Enakyo_wonderland.JPG",
    "author": "Alpsdake",
    "license": "CC BY-SA 4.0"
  },
  "way/498985945": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/a/a4/Menardartmuseum000.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Menardartmuseum000.jpg/250px-Menardartmuseum000.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Menardartmuseum000.jpg",
    "author": "menardartmuseum",
    "license": "Public domain"
  },
  "way/50288147": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/131109_Kenrokuen_Kanazawa_Ishikawa_pref_Japan00s3.jpg/960px-131109_Kenrokuen_Kanazawa_Ishikawa_pref_Japan00s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/131109_Kenrokuen_Kanazawa_Ishikawa_pref_Japan00s3.jpg/250px-131109_Kenrokuen_Kanazawa_Ishikawa_pref_Japan00s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:131109_Kenrokuen_Kanazawa_Ishikawa_pref_Japan00s3.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/508699824": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/2/24/Dokugasmuseum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/24/Dokugasmuseum.JPG/250px-Dokugasmuseum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 481,
    "page": "https://commons.wikimedia.org/wiki/File:Dokugasmuseum.JPG",
    "author": "Sveagal at English Wikipedia",
    "license": "CC BY-SA 3.0"
  },
  "way/50894728": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/Higashiyama_Zoo_and_Botanical_Gardens_Aerial.JPG/960px-Higashiyama_Zoo_and_Botanical_Gardens_Aerial.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/28/Higashiyama_Zoo_and_Botanical_Gardens_Aerial.JPG/250px-Higashiyama_Zoo_and_Botanical_Gardens_Aerial.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Higashiyama_Zoo_and_Botanical_Gardens_Aerial.JPG",
    "author": "outside",
    "license": "CC BY-SA 3.0"
  },
  "way/511585927": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Yokoyama_Taikan_Memorial_Hall.JPG/960px-Yokoyama_Taikan_Memorial_Hall.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Yokoyama_Taikan_Memorial_Hall.JPG/250px-Yokoyama_Taikan_Memorial_Hall.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Yokoyama_Taikan_Memorial_Hall.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "way/516619820": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/Former_Nishitagawa_District_Office_20240413.jpg/960px-Former_Nishitagawa_District_Office_20240413.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/71/Former_Nishitagawa_District_Office_20240413.jpg/250px-Former_Nishitagawa_District_Office_20240413.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Former_Nishitagawa_District_Office_20240413.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/522869869": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/Toyama_Prefectural_Museum_of_Art_and_Design_seen_from_Fugan_Unga_Kansui_Park_20180504.jpg/960px-Toyama_Prefectural_Museum_of_Art_and_Design_seen_from_Fugan_Unga_Kansui_Park_20180504.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/Toyama_Prefectural_Museum_of_Art_and_Design_seen_from_Fugan_Unga_Kansui_Park_20180504.jpg/250px-Toyama_Prefectural_Museum_of_Art_and_Design_seen_from_Fugan_Unga_Kansui_Park_20180504.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Toyama_Prefectural_Museum_of_Art_and_Design_seen_from_Fugan_Unga_Kansui_Park_20180504.jpg",
    "author": "掬茶",
    "license": "CC BY-SA 4.0"
  },
  "way/539368280": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/%E3%83%AA%E3%83%95%E3%83%88%E5%B1%B1%E9%A0%82%E9%A7%85.jpg/960px-%E3%83%AA%E3%83%95%E3%83%88%E5%B1%B1%E9%A0%82%E9%A7%85.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c3/%E3%83%AA%E3%83%95%E3%83%88%E5%B1%B1%E9%A0%82%E9%A7%85.jpg/250px-%E3%83%AA%E3%83%95%E3%83%88%E5%B1%B1%E9%A0%82%E9%A7%85.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:%E3%83%AA%E3%83%95%E3%83%88%E5%B1%B1%E9%A0%82%E9%A7%85.jpg",
    "author": "天橋立ビューランド2019",
    "license": "CC BY-SA 4.0"
  },
  "way/539538016": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Avatar_The_Way_of_Water_Tokyo_Press_Conference_%2852562513647%29.jpg/960px-Avatar_The_Way_of_Water_Tokyo_Press_Conference_%2852562513647%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ef/Avatar_The_Way_of_Water_Tokyo_Press_Conference_%2852562513647%29.jpg/250px-Avatar_The_Way_of_Water_Tokyo_Press_Conference_%2852562513647%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Avatar_The_Way_of_Water_Tokyo_Press_Conference_(52562513647).jpg",
    "author": "Dick Thomas Johnson from Tokyo, Japan",
    "license": "CC BY 2.0"
  },
  "way/539539784": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Minami-Chita_Beach_Land%EF%BC%88%E5%8D%97%E7%9F%A5%E5%A4%9A%E3%83%93%E3%83%BC%E3%83%81%E3%83%A9%E3%83%B3%E3%83%89%EF%BC%89.jpg/960px-Minami-Chita_Beach_Land%EF%BC%88%E5%8D%97%E7%9F%A5%E5%A4%9A%E3%83%93%E3%83%BC%E3%83%81%E3%83%A9%E3%83%B3%E3%83%89%EF%BC%89.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Minami-Chita_Beach_Land%EF%BC%88%E5%8D%97%E7%9F%A5%E5%A4%9A%E3%83%93%E3%83%BC%E3%83%81%E3%83%A9%E3%83%B3%E3%83%89%EF%BC%89.jpg/250px-Minami-Chita_Beach_Land%EF%BC%88%E5%8D%97%E7%9F%A5%E5%A4%9A%E3%83%93%E3%83%BC%E3%83%81%E3%83%A9%E3%83%B3%E3%83%89%EF%BC%89.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:Minami-Chita_Beach_Land%EF%BC%88%E5%8D%97%E7%9F%A5%E5%A4%9A%E3%83%93%E3%83%BC%E3%83%81%E3%83%A9%E3%83%B3%E3%83%89%EF%BC%89.jpg",
    "author": "Yusuke Kawasaki from Tokyo, Japan",
    "license": "CC BY 2.0"
  },
  "way/539541663": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Fujiexpress_T1708.jpeg/960px-Fujiexpress_T1708.jpeg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dd/Fujiexpress_T1708.jpeg/250px-Fujiexpress_T1708.jpeg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 457,
    "page": "https://commons.wikimedia.org/wiki/File:Fujiexpress_T1708.jpeg",
    "author": "ja:User:江戸前鰻",
    "license": "CC BY 3.0"
  },
  "way/539542304": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/Jupiter_roller_coaster_at_Kijima_Kogen.jpg/960px-Jupiter_roller_coaster_at_Kijima_Kogen.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/Jupiter_roller_coaster_at_Kijima_Kogen.jpg/250px-Jupiter_roller_coaster_at_Kijima_Kogen.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Jupiter_roller_coaster_at_Kijima_Kogen.jpg",
    "author": "Martin Lewison",
    "license": "CC BY-SA 2.0"
  },
  "way/540892146": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/8/83/T-48301_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/T-48301_01.jpg/250px-T-48301_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 424,
    "page": "https://commons.wikimedia.org/wiki/File:T-48301_01.jpg",
    "author": "Tymymt",
    "license": "CC BY-SA 3.0"
  },
  "way/541648365": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Ariake_Sports_Center_seen_from_Rainbow_Bridge.jpg/960px-Ariake_Sports_Center_seen_from_Rainbow_Bridge.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Ariake_Sports_Center_seen_from_Rainbow_Bridge.jpg/250px-Ariake_Sports_Center_seen_from_Rainbow_Bridge.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 511,
    "page": "https://commons.wikimedia.org/wiki/File:Ariake_Sports_Center_seen_from_Rainbow_Bridge.jpg",
    "author": "Grendelkhan",
    "license": "CC BY-SA 4.0"
  },
  "way/552135649": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Huis_Ten_Bosch_-_01.jpg/960px-Huis_Ten_Bosch_-_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8b/Huis_Ten_Bosch_-_01.jpg/250px-Huis_Ten_Bosch_-_01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Huis_Ten_Bosch_-_01.jpg",
    "author": "JKT-c",
    "license": "CC BY 3.0"
  },
  "way/552291472": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Nagai_Botanical_Garden%2C_Nemophila_flowers_001.jpg/960px-Nagai_Botanical_Garden%2C_Nemophila_flowers_001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/74/Nagai_Botanical_Garden%2C_Nemophila_flowers_001.jpg/250px-Nagai_Botanical_Garden%2C_Nemophila_flowers_001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Nagai_Botanical_Garden,_Nemophila_flowers_001.jpg",
    "author": "Naokijp",
    "license": "CC BY-SA 4.0"
  },
  "way/556726582": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Koriyama_City_Museum_of_Art.jpg/960px-Koriyama_City_Museum_of_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fc/Koriyama_City_Museum_of_Art.jpg/250px-Koriyama_City_Museum_of_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Koriyama_City_Museum_of_Art.jpg",
    "author": "yisris / Yuichi",
    "license": "CC BY-SA 2.0"
  },
  "way/556758191": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Towada_art_center.JPG/960px-Towada_art_center.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d4/Towada_art_center.JPG/250px-Towada_art_center.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Towada_art_center.JPG",
    "author": "Angaurits",
    "license": "CC0"
  },
  "way/558668713": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/0/04/DPP_0480_convert_20130705221201.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://upload.wikimedia.org/wikipedia/commons/0/04/DPP_0480_convert_20130705221201.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "width": 640,
    "height": 384,
    "page": "https://commons.wikimedia.org/wiki/File:DPP_0480_convert_20130705221201.jpg",
    "author": "Ryoucoro",
    "license": "CC BY-SA 3.0"
  },
  "way/55952292": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/BGFSOCU05s3200.jpg/960px-BGFSOCU05s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/BGFSOCU05s3200.jpg/250px-BGFSOCU05s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:BGFSOCU05s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/560055550": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Manoukpark_Open_space_with_grass201505.jpg/960px-Manoukpark_Open_space_with_grass201505.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Manoukpark_Open_space_with_grass201505.jpg/250px-Manoukpark_Open_space_with_grass201505.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Manoukpark_Open_space_with_grass201505.jpg",
    "author": "osami",
    "license": "Public domain"
  },
  "way/568389897": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Kamakura_Museum_of_History_%26_Culture_1.jpg/960px-Kamakura_Museum_of_History_%26_Culture_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Kamakura_Museum_of_History_%26_Culture_1.jpg/250px-Kamakura_Museum_of_History_%26_Culture_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kamakura_Museum_of_History_%26_Culture_1.jpg",
    "author": "Indiana jo",
    "license": "CC BY-SA 4.0"
  },
  "way/569819306": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/United_Cinema_Toyohashi_18_ac_%281%29.jpg/960px-United_Cinema_Toyohashi_18_ac_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/United_Cinema_Toyohashi_18_ac_%281%29.jpg/250px-United_Cinema_Toyohashi_18_ac_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:United_Cinema_Toyohashi_18_ac_(1).jpg",
    "author": "Asturio Cantabrio",
    "license": "CC BY-SA 4.0"
  },
  "way/57111281": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Nijo_Castle.jpg/960px-Nijo_Castle.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4e/Nijo_Castle.jpg/250px-Nijo_Castle.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 285,
    "page": "https://commons.wikimedia.org/wiki/File:Nijo_Castle.jpg",
    "author": "Keith Pomakis",
    "license": "CC BY-SA 2.5"
  },
  "way/572498043": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Sompo_japan_museum_of_arts_shinjuku.jpg/960px-Sompo_japan_museum_of_arts_shinjuku.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/83/Sompo_japan_museum_of_arts_shinjuku.jpg/250px-Sompo_japan_museum_of_arts_shinjuku.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 388,
    "page": "https://commons.wikimedia.org/wiki/File:Sompo_japan_museum_of_arts_shinjuku.jpg",
    "author": "Tengusabaki",
    "license": "CC BY-SA 4.0"
  },
  "way/577424968": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Former_Iwasaki_Family_House_and_Garden_2010.jpg/960px-Former_Iwasaki_Family_House_and_Garden_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ab/Former_Iwasaki_Family_House_and_Garden_2010.jpg/250px-Former_Iwasaki_Family_House_and_Garden_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 432,
    "page": "https://commons.wikimedia.org/wiki/File:Former_Iwasaki_Family_House_and_Garden_2010.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/579430112": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f6/Tennoji-Zoo1.jpg/960px-Tennoji-Zoo1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f6/Tennoji-Zoo1.jpg/250px-Tennoji-Zoo1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 476,
    "page": "https://commons.wikimedia.org/wiki/File:Tennoji-Zoo1.jpg",
    "author": "KENPEI",
    "license": "CC BY-SA 3.0"
  },
  "way/582752051": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Toyota_tecno_museum.jpg/960px-Toyota_tecno_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b3/Toyota_tecno_museum.jpg/250px-Toyota_tecno_museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Toyota_tecno_museum.jpg",
    "author": "Bariston",
    "license": "CC BY-SA 4.0"
  },
  "way/582873410": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/%E5%A4%A7%E5%9E%A3%E5%B8%82%E9%83%B7%E5%9C%9F%E9%A4%A8.jpg/960px-%E5%A4%A7%E5%9E%A3%E5%B8%82%E9%83%B7%E5%9C%9F%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/51/%E5%A4%A7%E5%9E%A3%E5%B8%82%E9%83%B7%E5%9C%9F%E9%A4%A8.jpg/250px-%E5%A4%A7%E5%9E%A3%E5%B8%82%E9%83%B7%E5%9C%9F%E9%A4%A8.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E5%A4%A7%E5%9E%A3%E5%B8%82%E9%83%B7%E5%9C%9F%E9%A4%A8.jpg",
    "author": "Opqr",
    "license": "CC BY-SA 4.0"
  },
  "way/583257984": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Kashiwazaki_City_Museum%2C_Kashiwazaki%2C_Niigata%2C_Japan%2C_November_2023.jpg/960px-Kashiwazaki_City_Museum%2C_Kashiwazaki%2C_Niigata%2C_Japan%2C_November_2023.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/80/Kashiwazaki_City_Museum%2C_Kashiwazaki%2C_Niigata%2C_Japan%2C_November_2023.jpg/250px-Kashiwazaki_City_Museum%2C_Kashiwazaki%2C_Niigata%2C_Japan%2C_November_2023.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kashiwazaki_City_Museum,_Kashiwazaki,_Niigata,_Japan,_November_2023.jpg",
    "author": "Tail furry",
    "license": "CC BY-SA 4.0"
  },
  "way/585543133": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Genkyuen09s3200.jpg/960px-Genkyuen09s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/04/Genkyuen09s3200.jpg/250px-Genkyuen09s3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Genkyuen09s3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/59203234": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Zoorasia100403.JPG/960px-Zoorasia100403.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Zoorasia100403.JPG/250px-Zoorasia100403.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Zoorasia100403.JPG",
    "author": "Space Key",
    "license": "CC BY 3.0"
  },
  "way/595972708": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Ichikawa_Zoo_Main_Gate_20170204.jpg/960px-Ichikawa_Zoo_Main_Gate_20170204.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Ichikawa_Zoo_Main_Gate_20170204.jpg/250px-Ichikawa_Zoo_Main_Gate_20170204.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Ichikawa_Zoo_Main_Gate_20170204.jpg",
    "author": "四葉亭四迷",
    "license": "CC BY-SA 4.0"
  },
  "way/606180572": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/%E7%9F%B3%E5%B7%9D%E7%9C%8C%E8%BC%AA%E5%B3%B6%E6%BC%86%E8%8A%B8%E7%BE%8E%E8%A1%93%E9%A4%A8%E5%A4%96%E8%A6%B3.jpg/960px-%E7%9F%B3%E5%B7%9D%E7%9C%8C%E8%BC%AA%E5%B3%B6%E6%BC%86%E8%8A%B8%E7%BE%8E%E8%A1%93%E9%A4%A8%E5%A4%96%E8%A6%B3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/88/%E7%9F%B3%E5%B7%9D%E7%9C%8C%E8%BC%AA%E5%B3%B6%E6%BC%86%E8%8A%B8%E7%BE%8E%E8%A1%93%E9%A4%A8%E5%A4%96%E8%A6%B3.jpg/250px-%E7%9F%B3%E5%B7%9D%E7%9C%8C%E8%BC%AA%E5%B3%B6%E6%BC%86%E8%8A%B8%E7%BE%8E%E8%A1%93%E9%A4%A8%E5%A4%96%E8%A6%B3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E7%9F%B3%E5%B7%9D%E7%9C%8C%E8%BC%AA%E5%B3%B6%E6%BC%86%E8%8A%B8%E7%BE%8E%E8%A1%93%E9%A4%A8%E5%A4%96%E8%A6%B3.jpg",
    "author": "石川県輪島漆芸美術館",
    "license": "CC BY-SA 4.0"
  },
  "way/616920786": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Kurashiki_Ohara_Art_Museum02nt3200.jpg/960px-Kurashiki_Ohara_Art_Museum02nt3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Kurashiki_Ohara_Art_Museum02nt3200.jpg/250px-Kurashiki_Ohara_Art_Museum02nt3200.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 962,
    "page": "https://commons.wikimedia.org/wiki/File:Kurashiki_Ohara_Art_Museum02nt3200.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/617629142": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Gifu_City_Science_Museum_1.JPG/960px-Gifu_City_Science_Museum_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/Gifu_City_Science_Museum_1.JPG/250px-Gifu_City_Science_Museum_1.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Gifu_City_Science_Museum_1.JPG",
    "author": "Hide-sp",
    "license": "CC BY-SA 3.0"
  },
  "way/627048947": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Mt.Asama_05.jpg/960px-Mt.Asama_05.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e9/Mt.Asama_05.jpg/250px-Mt.Asama_05.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Mt.Asama_05.jpg",
    "author": "Σ64",
    "license": "CC BY 3.0"
  },
  "way/629127344": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Manabot_Nusamai_Kushiro_Hokkaido_Japan02n.jpg/960px-Manabot_Nusamai_Kushiro_Hokkaido_Japan02n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/38/Manabot_Nusamai_Kushiro_Hokkaido_Japan02n.jpg/250px-Manabot_Nusamai_Kushiro_Hokkaido_Japan02n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:Manabot_Nusamai_Kushiro_Hokkaido_Japan02n.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/633563771": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Nagi_Vicarya_Museum_A.jpg/960px-Nagi_Vicarya_Museum_A.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Nagi_Vicarya_Museum_A.jpg/250px-Nagi_Vicarya_Museum_A.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Nagi_Vicarya_Museum_A.jpg",
    "author": "さかおり",
    "license": "CC BY-SA 4.0"
  },
  "way/637680775": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Tama-zoo.jpg/960px-Tama-zoo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Tama-zoo.jpg/250px-Tama-zoo.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Tama-zoo.jpg",
    "author": "Dddeco at Japanese Wikipedia",
    "license": "CC BY-SA 3.0"
  },
  "way/638940247": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Nishida_Museum.jpg/960px-Nishida_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/79/Nishida_Museum.jpg/250px-Nishida_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Nishida_Museum.jpg",
    "author": "Hirorinmasa",
    "license": "CC BY-SA 3.0"
  },
  "way/64747104": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/20200119_Sapporo_Clock_Tower.jpg/960px-20200119_Sapporo_Clock_Tower.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0a/20200119_Sapporo_Clock_Tower.jpg/250px-20200119_Sapporo_Clock_Tower.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 898,
    "page": "https://commons.wikimedia.org/wiki/File:20200119_Sapporo_Clock_Tower.jpg",
    "author": "Balon Greyjoy",
    "license": "CC0"
  },
  "way/649755592": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/%E7%94%BA%E7%94%B0%E3%83%AA%E3%82%B9%E5%9C%92%E3%80%81%E6%94%BE%E3%81%97%E9%A3%BC%E3%81%84%E5%BA%83%E5%A0%B4_-_panoramio.jpg/960px-%E7%94%BA%E7%94%B0%E3%83%AA%E3%82%B9%E5%9C%92%E3%80%81%E6%94%BE%E3%81%97%E9%A3%BC%E3%81%84%E5%BA%83%E5%A0%B4_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/46/%E7%94%BA%E7%94%B0%E3%83%AA%E3%82%B9%E5%9C%92%E3%80%81%E6%94%BE%E3%81%97%E9%A3%BC%E3%81%84%E5%BA%83%E5%A0%B4_-_panoramio.jpg/250px-%E7%94%BA%E7%94%B0%E3%83%AA%E3%82%B9%E5%9C%92%E3%80%81%E6%94%BE%E3%81%97%E9%A3%BC%E3%81%84%E5%BA%83%E5%A0%B4_-_panoramio.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E7%94%BA%E7%94%B0%E3%83%AA%E3%82%B9%E5%9C%92%E3%80%81%E6%94%BE%E3%81%97%E9%A3%BC%E3%81%84%E5%BA%83%E5%A0%B4_-_panoramio.jpg",
    "author": "kaduki",
    "license": "CC BY 3.0"
  },
  "way/657142756": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/SUNTOPIA_WORLD.JPG/960px-SUNTOPIA_WORLD.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/SUNTOPIA_WORLD.JPG/250px-SUNTOPIA_WORLD.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:SUNTOPIA_WORLD.JPG",
    "author": "Altomarina",
    "license": "CC BY-SA 3.0"
  },
  "way/658567864": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Tottori_prefectural_museum01_1920.jpg/960px-Tottori_prefectural_museum01_1920.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/Tottori_prefectural_museum01_1920.jpg/250px-Tottori_prefectural_museum01_1920.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 426,
    "page": "https://commons.wikimedia.org/wiki/File:Tottori_prefectural_museum01_1920.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/660871771": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/5/52/Kumamoto_City_Zoological_and_Botanical_Gardens.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/Kumamoto_City_Zoological_and_Botanical_Gardens.jpg/250px-Kumamoto_City_Zoological_and_Botanical_Gardens.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kumamoto_City_Zoological_and_Botanical_Gardens.jpg",
    "author": "Simasakon",
    "license": "CC BY-SA 3.0"
  },
  "way/662040899": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/1/16/Rokko_alpine_botanical_garden02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/16/Rokko_alpine_botanical_garden02.jpg/250px-Rokko_alpine_botanical_garden02.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Rokko_alpine_botanical_garden02.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/670470323": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Shikoku_Aquarium2.jpg/960px-Shikoku_Aquarium2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Shikoku_Aquarium2.jpg/250px-Shikoku_Aquarium2.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Shikoku_Aquarium2.jpg",
    "author": "Totti",
    "license": "CC BY-SA 4.0"
  },
  "way/675609772": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/Niiminankixhikinenkan.JPG/960px-Niiminankixhikinenkan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/63/Niiminankixhikinenkan.JPG/250px-Niiminankixhikinenkan.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Niiminankixhikinenkan.JPG",
    "author": "Bariston",
    "license": "CC BY-SA 4.0"
  },
  "way/676513430": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Kinosaki_mugiwara2048.jpg/960px-Kinosaki_mugiwara2048.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5a/Kinosaki_mugiwara2048.jpg/250px-Kinosaki_mugiwara2048.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 853,
    "page": "https://commons.wikimedia.org/wiki/File:Kinosaki_mugiwara2048.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/679798418": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Onomichi_City_Museum_of_Art.jpg/960px-Onomichi_City_Museum_of_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/Onomichi_City_Museum_of_Art.jpg/250px-Onomichi_City_Museum_of_Art.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Onomichi_City_Museum_of_Art.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/686999911": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Kobe_municipal_forest_botanical_garden13s3872.jpg/960px-Kobe_municipal_forest_botanical_garden13s3872.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5e/Kobe_municipal_forest_botanical_garden13s3872.jpg/250px-Kobe_municipal_forest_botanical_garden13s3872.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Kobe_municipal_forest_botanical_garden13s3872.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/691204174": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/Science_Museum_of_Bridges_20150920.JPG/960px-Science_Museum_of_Bridges_20150920.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/02/Science_Museum_of_Bridges_20150920.JPG/250px-Science_Museum_of_Bridges_20150920.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Science_Museum_of_Bridges_20150920.JPG",
    "author": "そらみみ (Soramimi)",
    "license": "CC BY-SA 4.0"
  },
  "way/695599052": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Kenchoji_Sanmon_2009.jpg/960px-Kenchoji_Sanmon_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a4/Kenchoji_Sanmon_2009.jpg/250px-Kenchoji_Sanmon_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 525,
    "page": "https://commons.wikimedia.org/wiki/File:Kenchoji_Sanmon_2009.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/695600376": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Meigetsu-in_Kamakura_Main-Hall.jpg/960px-Meigetsu-in_Kamakura_Main-Hall.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9b/Meigetsu-in_Kamakura_Main-Hall.jpg/250px-Meigetsu-in_Kamakura_Main-Hall.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 428,
    "page": "https://commons.wikimedia.org/wiki/File:Meigetsu-in_Kamakura_Main-Hall.jpg",
    "author": "Tarourashima",
    "license": "Public domain"
  },
  "way/718120975": {
    "url": "https://upload.wikimedia.org/wikipedia/commons/d/db/Nagasakigenbaku.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail_unscaled",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/db/Nagasakigenbaku.jpg/250px-Nagasakigenbaku.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 479,
    "page": "https://commons.wikimedia.org/wiki/File:Nagasakigenbaku.jpg",
    "author": "Japanbird at Japanese Wikipedia ( :ja:User:海人 )",
    "license": "CC BY-SA 3.0"
  },
  "way/727347470": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/New_Enoshima_Aquarium.JPG/960px-New_Enoshima_Aquarium.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ec/New_Enoshima_Aquarium.JPG/250px-New_Enoshima_Aquarium.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:New_Enoshima_Aquarium.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "way/735010164": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Yuzo_Yamamoto2.JPG/960px-Yuzo_Yamamoto2.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/Yuzo_Yamamoto2.JPG/250px-Yuzo_Yamamoto2.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 478,
    "page": "https://commons.wikimedia.org/wiki/File:Yuzo_Yamamoto2.JPG",
    "author": "江戸村のとくぞう (Edomura no Tokuzo)",
    "license": "CC BY-SA 4.0"
  },
  "way/756070005": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Gate_-_Hayashibara_Museum_of_Art_-_DSC01773.JPG/960px-Gate_-_Hayashibara_Museum_of_Art_-_DSC01773.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b7/Gate_-_Hayashibara_Museum_of_Art_-_DSC01773.JPG/250px-Gate_-_Hayashibara_Museum_of_Art_-_DSC01773.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Gate_-_Hayashibara_Museum_of_Art_-_DSC01773.JPG",
    "author": "Daderot",
    "license": "Public domain"
  },
  "way/760889100": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Kenninji01s1920.jpg/960px-Kenninji01s1920.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Kenninji01s1920.jpg/250px-Kenninji01s1920.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kenninji01s1920.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/76187056": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Edo-Tokyo_Museum.jpg/960px-Edo-Tokyo_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Edo-Tokyo_Museum.jpg/250px-Edo-Tokyo_Museum.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 512,
    "page": "https://commons.wikimedia.org/wiki/File:Edo-Tokyo_Museum.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/768438794": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Gunma_Museum_of_Art%2C_Tatebayashi_1.jpg/960px-Gunma_Museum_of_Art%2C_Tatebayashi_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d8/Gunma_Museum_of_Art%2C_Tatebayashi_1.jpg/250px-Gunma_Museum_of_Art%2C_Tatebayashi_1.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Gunma_Museum_of_Art,_Tatebayashi_1.jpg",
    "author": "photo: Qurren ( talk ) Taken with Canon IXY 430F (Digital I…",
    "license": "CC BY-SA 3.0"
  },
  "way/768727788": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Asamushi_Aquarium_Aomori_Japan03n.jpg/960px-Asamushi_Aquarium_Aomori_Japan03n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6a/Asamushi_Aquarium_Aomori_Japan03n.jpg/250px-Asamushi_Aquarium_Aomori_Japan03n.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Asamushi_Aquarium_Aomori_Japan03n.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/7836744": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Hamarikyu_Garden_as_seen_from_Shiodome.jpg/960px-Hamarikyu_Garden_as_seen_from_Shiodome.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Hamarikyu_Garden_as_seen_from_Shiodome.jpg/250px-Hamarikyu_Garden_as_seen_from_Shiodome.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 605,
    "page": "https://commons.wikimedia.org/wiki/File:Hamarikyu_Garden_as_seen_from_Shiodome.jpg",
    "author": "Wikimedia Commons",
    "license": "CC BY-SA 3.0"
  },
  "way/807500706": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Suginami_Historical_Museum.JPG/960px-Suginami_Historical_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/aa/Suginami_Historical_Museum.JPG/250px-Suginami_Historical_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Suginami_Historical_Museum.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "way/81050878": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/%E6%96%B0%E6%BD%9F%E5%B8%82%E6%B0%B4%E6%97%8F%E9%A4%A8%E3%83%9E%E3%83%AA%E3%83%B3%E3%83%94%E3%82%A2%E6%97%A5%E6%9C%AC%E6%B5%B7.jpg/960px-%E6%96%B0%E6%BD%9F%E5%B8%82%E6%B0%B4%E6%97%8F%E9%A4%A8%E3%83%9E%E3%83%AA%E3%83%B3%E3%83%94%E3%82%A2%E6%97%A5%E6%9C%AC%E6%B5%B7.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c9/%E6%96%B0%E6%BD%9F%E5%B8%82%E6%B0%B4%E6%97%8F%E9%A4%A8%E3%83%9E%E3%83%AA%E3%83%B3%E3%83%94%E3%82%A2%E6%97%A5%E6%9C%AC%E6%B5%B7.jpg/250px-%E6%96%B0%E6%BD%9F%E5%B8%82%E6%B0%B4%E6%97%8F%E9%A4%A8%E3%83%9E%E3%83%AA%E3%83%B3%E3%83%94%E3%82%A2%E6%97%A5%E6%9C%AC%E6%B5%B7.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:%E6%96%B0%E6%BD%9F%E5%B8%82%E6%B0%B4%E6%97%8F%E9%A4%A8%E3%83%9E%E3%83%AA%E3%83%B3%E3%83%94%E3%82%A2%E6%97%A5%E6%9C%AC%E6%B5%B7.jpg",
    "author": "Saganon",
    "license": "CC BY 3.0"
  },
  "way/81366899": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Pond_-_Institute_for_Nature_Study%2C_Tokyo_-_DSC02096.JPG/960px-Pond_-_Institute_for_Nature_Study%2C_Tokyo_-_DSC02096.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/93/Pond_-_Institute_for_Nature_Study%2C_Tokyo_-_DSC02096.JPG/250px-Pond_-_Institute_for_Nature_Study%2C_Tokyo_-_DSC02096.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Pond_-_Institute_for_Nature_Study,_Tokyo_-_DSC02096.JPG",
    "author": "Daderot",
    "license": "CC0"
  },
  "way/82602383": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/250505_Korakuen_Okayama_Japan06s3.jpg/960px-250505_Korakuen_Okayama_Japan06s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1d/250505_Korakuen_Okayama_Japan06s3.jpg/250px-250505_Korakuen_Okayama_Japan06s3.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:250505_Korakuen_Okayama_Japan06s3.jpg",
    "author": "663highland",
    "license": "CC BY-SA 4.0"
  },
  "way/832883030": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/%E3%81%AE%E3%81%BC%E3%82%8A%E3%81%B9%E3%81%A4%E3%82%AF%E3%83%9E%E7%89%A7%E5%A0%B41.jpg/960px-%E3%81%AE%E3%81%BC%E3%82%8A%E3%81%B9%E3%81%A4%E3%82%AF%E3%83%9E%E7%89%A7%E5%A0%B41.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/%E3%81%AE%E3%81%BC%E3%82%8A%E3%81%B9%E3%81%A4%E3%82%AF%E3%83%9E%E7%89%A7%E5%A0%B41.jpg/250px-%E3%81%AE%E3%81%BC%E3%82%8A%E3%81%B9%E3%81%A4%E3%82%AF%E3%83%9E%E7%89%A7%E5%A0%B41.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 528,
    "page": "https://commons.wikimedia.org/wiki/File:%E3%81%AE%E3%81%BC%E3%82%8A%E3%81%B9%E3%81%A4%E3%82%AF%E3%83%9E%E7%89%A7%E5%A0%B41.jpg",
    "author": "Kinden K さん https://www.flickr.com/photos/kinden/",
    "license": "CC BY-SA 2.0"
  },
  "way/840547397": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/ROMANCECAR_MUSEUM_20210423.jpg/960px-ROMANCECAR_MUSEUM_20210423.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/ROMANCECAR_MUSEUM_20210423.jpg/250px-ROMANCECAR_MUSEUM_20210423.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:ROMANCECAR_MUSEUM_20210423.jpg",
    "author": "Kaze315",
    "license": "CC BY-SA 4.0"
  },
  "way/847907602": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Shouwa_Museum_ac_%281%29.jpg/960px-Shouwa_Museum_ac_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/Shouwa_Museum_ac_%281%29.jpg/250px-Shouwa_Museum_ac_%281%29.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 425,
    "page": "https://commons.wikimedia.org/wiki/File:Shouwa_Museum_ac_(1).jpg",
    "author": "Asturio Cantabrio",
    "license": "CC BY-SA 4.0"
  },
  "way/868558929": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Kawagoe_City_Museum.JPG/960px-Kawagoe_City_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6f/Kawagoe_City_Museum.JPG/250px-Kawagoe_City_Museum.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Kawagoe_City_Museum.JPG",
    "author": "あばさー (Abasaa)",
    "license": "Public domain"
  },
  "way/876150436": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/National_Crafts_Museum_in_Kanazawa_20201116-001.jpg/960px-National_Crafts_Museum_in_Kanazawa_20201116-001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/00/National_Crafts_Museum_in_Kanazawa_20201116-001.jpg/250px-National_Crafts_Museum_in_Kanazawa_20201116-001.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:National_Crafts_Museum_in_Kanazawa_20201116-001.jpg",
    "author": "J o",
    "license": "CC BY-SA 4.0"
  },
  "way/883689331": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/%E6%B3%89%E9%8F%A1%E8%8A%B1%E8%A8%98%E5%BF%B5%E9%A4%A8004.jpg/960px-%E6%B3%89%E9%8F%A1%E8%8A%B1%E8%A8%98%E5%BF%B5%E9%A4%A8004.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/25/%E6%B3%89%E9%8F%A1%E8%8A%B1%E8%A8%98%E5%BF%B5%E9%A4%A8004.jpg/250px-%E6%B3%89%E9%8F%A1%E8%8A%B1%E8%A8%98%E5%BF%B5%E9%A4%A8004.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:%E6%B3%89%E9%8F%A1%E8%8A%B1%E8%A8%98%E5%BF%B5%E9%A4%A8004.jpg",
    "author": "金沢市",
    "license": "CC BY 2.1 jp"
  },
  "way/88383441": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Kanagawa_Prefectural_Museum_of_Cultural_History_2009.jpg/960px-Kanagawa_Prefectural_Museum_of_Cultural_History_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/5/5b/Kanagawa_Prefectural_Museum_of_Cultural_History_2009.jpg/250px-Kanagawa_Prefectural_Museum_of_Cultural_History_2009.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 492,
    "page": "https://commons.wikimedia.org/wiki/File:Kanagawa_Prefectural_Museum_of_Cultural_History_2009.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/921353198": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/140927_Nara_National_Museum_Nara_Japan03bs5.jpg/960px-140927_Nara_National_Museum_Nara_Japan03bs5.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0b/140927_Nara_National_Museum_Nara_Japan03bs5.jpg/250px-140927_Nara_National_Museum_Nara_Japan03bs5.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:140927_Nara_National_Museum_Nara_Japan03bs5.jpg",
    "author": "663highland",
    "license": "CC BY 2.5"
  },
  "way/942000435": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Nagoya_City_Science_Museum-March_2012.jpg/960px-Nagoya_City_Science_Museum-March_2012.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2c/Nagoya_City_Science_Museum-March_2012.jpg/250px-Nagoya_City_Science_Museum-March_2012.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 360,
    "page": "https://commons.wikimedia.org/wiki/File:Nagoya_City_Science_Museum-March_2012.jpg",
    "author": "名古屋太郎",
    "license": "CC BY-SA 3.0"
  },
  "way/95100374": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Museum_of_Modern_Art_Ibaraki.JPG/960px-Museum_of_Modern_Art_Ibaraki.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/08/Museum_of_Modern_Art_Ibaraki.JPG/250px-Museum_of_Modern_Art_Ibaraki.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:Museum_of_Modern_Art_Ibaraki.JPG",
    "author": "Abasaa",
    "license": "Public domain"
  },
  "way/95633646": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Shoto_Museum_of_Art_2010.jpg/960px-Shoto_Museum_of_Art_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0c/Shoto_Museum_of_Art_2010.jpg/250px-Shoto_Museum_of_Art_2010.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 431,
    "page": "https://commons.wikimedia.org/wiki/File:Shoto_Museum_of_Art_2010.jpg",
    "author": "Wiiii",
    "license": "CC BY-SA 3.0"
  },
  "way/97082272": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/Isuien_and_Nandaimon.JPG/960px-Isuien_and_Nandaimon.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/af/Isuien_and_Nandaimon.JPG/250px-Isuien_and_Nandaimon.JPG?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 427,
    "page": "https://commons.wikimedia.org/wiki/File:Isuien_and_Nandaimon.JPG",
    "author": "Kimon Berlin ( Gribeco )",
    "license": "CC BY-SA 4.0"
  },
  "way/98106475": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/KyotoBotanicalGarden.jpg/960px-KyotoBotanicalGarden.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/KyotoBotanicalGarden.jpg/250px-KyotoBotanicalGarden.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 480,
    "page": "https://commons.wikimedia.org/wiki/File:KyotoBotanicalGarden.jpg",
    "author": "PlusMinus",
    "license": "CC BY-SA 3.0"
  },
  "way/99270201": {
    "url": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Asakusa_Hanayashiki_-01.jpg/960px-Asakusa_Hanayashiki_-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "thumb": "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1c/Asakusa_Hanayashiki_-01.jpg/250px-Asakusa_Hanayashiki_-01.jpg?utm_source=commons.wikimedia.org&utm_campaign=imageinfo&utm_content=thumbnail",
    "width": 640,
    "height": 398,
    "page": "https://commons.wikimedia.org/wiki/File:Asakusa_Hanayashiki_-01.jpg",
    "author": "Aimaimyi",
    "license": "CC BY-SA 3.0"
  }
};
