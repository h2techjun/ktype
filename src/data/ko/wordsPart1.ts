import type { TypingStage, TypingItem } from "../types";

export type KoWordRow = [text: string, gloss: string];
export const makeKoWords = (rows: KoWordRow[]): TypingItem[] =>
  rows.map(([text, gloss]) => ({ text, gloss }));

// 한글 단어 Part 1 (테마 1~5, 250단어)
export const KO_WORDS_PART1: TypingStage[] = [
  {
    id: "ko-word-daily",
    kind: "word",
    order: 1,
    title: { ko: "생활 기초 단어", en: "Everyday basics" },
    items: makeKoWords([
      ["사과", "apple"], ["학교", "school"], ["친구", "friend"], ["가족", "family"], ["사랑", "love"],
      ["시간", "time"], ["사람", "person"], ["이름", "name"], ["선물", "gift"], ["여행", "travel"],
      ["약속", "promise"], ["생일", "birthday"], ["전화", "phone"], ["편지", "letter"], ["사진", "photo"],
      ["일기", "diary"], ["열쇠", "key"], ["지갑", "wallet"], ["거울", "mirror"], ["창문", "window"],
      ["문", "door"], ["방", "room"], ["부엌", "kitchen"], ["거실", "living room"], ["화장실", "restroom"],
      ["침대", "bed"], ["소파", "sofa"], ["식탁", "dining table"], ["냉장고", "refrigerator"], ["세탁기", "washing machine"],
      ["청소기", "vacuum cleaner"], ["선풍기", "fan"], ["에어컨", "air conditioner"], ["텔레비전", "television"], ["라디오", "radio"],
      ["시계", "clock"], ["달력", "calendar"], ["가위", "scissors"], ["풀", "glue"], ["테이프", "tape"],
      ["종이", "paper"], ["공책", "notebook"], ["연필", "pencil"], ["지우개", "eraser"], ["볼펜", "ballpoint pen"],
      ["책", "book"], ["신문", "newspaper"], ["잡지", "magazine"], ["지도", "map"], ["봉투", "envelope"],
    ]),
  },
  {
    id: "ko-word-nature",
    kind: "word",
    order: 2,
    title: { ko: "자연 · 날씨", en: "Nature & weather" },
    items: makeKoWords([
      ["하늘", "sky"], ["바다", "sea"], ["나무", "tree"], ["꽃", "flower"], ["구름", "cloud"],
      ["바람", "wind"], ["별", "star"], ["달", "moon"], ["산", "mountain"], ["강", "river"],
      ["햇살", "sunlight"], ["무지개", "rainbow"], ["소나기", "rain shower"], ["안개", "fog"], ["파도", "wave"],
      ["숲", "forest"], ["호수", "lake"], ["폭포", "waterfall"], ["단풍", "autumn leaves"], ["새벽", "dawn"],
      ["노을", "sunset"], ["태양", "sun"], ["별빛", "starlight"], ["달빛", "moonlight"], ["이슬", "dew"],
      ["서리", "frost"], ["우박", "hail"], ["태풍", "typhoon"], ["장마", "monsoon"], ["가뭄", "drought"],
      ["지진", "earthquake"], ["화산", "volcano"], ["계곡", "valley"], ["들판", "field"], ["초원", "grassland"],
      ["사막", "desert"], ["섬", "island"], ["절벽", "cliff"], ["동굴", "cave"], ["바위", "rock"],
      ["모래", "sand"], ["흙", "soil"], ["잔디", "grass"], ["나뭇잎", "leaf"], ["뿌리", "root"],
      ["줄기", "stem"], ["씨앗", "seed"], ["열매", "fruit"], ["꽃잎", "petal"], ["향기", "fragrance"],
    ]),
  },
  {
    id: "ko-word-food",
    kind: "word",
    order: 3,
    title: { ko: "음식 · 요리", en: "Food & dishes" },
    items: makeKoWords([
      ["김치", "kimchi"], ["라면", "ramen"], ["비빔밥", "bibimbap"], ["불고기", "bulgogi"], ["떡볶이", "tteokbokki"],
      ["김밥", "gimbap"], ["만두", "dumpling"], ["삼겹살", "pork belly"], ["된장국", "soybean soup"], ["미역국", "seaweed soup"],
      ["순두부", "soft tofu"], ["갈비탕", "short rib soup"], ["삼계탕", "ginseng chicken soup"], ["냉면", "cold noodles"], ["칼국수", "knife-cut noodles"],
      ["잔치국수", "banquet noodles"], ["파전", "scallion pancake"], ["잡채", "japchae"], ["볶음밥", "fried rice"], ["오므라이스", "omelet rice"],
      ["돈가스", "pork cutlet"], ["카레", "curry"], ["초밥", "sushi"], ["우동", "udon"], ["파스타", "pasta"],
      ["피자", "pizza"], ["햄버거", "hamburger"], ["샌드위치", "sandwich"], ["샐러드", "salad"], ["스테이크", "steak"],
      ["수프", "soup"], ["치킨", "fried chicken"], ["족발", "braised pig trotters"], ["보쌈", "boiled pork wraps"], ["순대", "blood sausage"],
      ["어묵", "fish cake"], ["호떡", "sweet pancake"], ["붕어빵", "fish-shaped pastry"], ["계란말이", "rolled omelet"], ["제육볶음", "spicy stir-fried pork"],
      ["고등어", "mackerel"], ["갈치", "hairtail fish"], ["새우", "shrimp"], ["오징어", "squid"], ["조개", "clam"],
      ["두부", "tofu"], ["계란", "egg"], ["소고기", "beef"], ["돼지고기", "pork"], ["닭고기", "chicken"],
    ]),
  },
  {
    id: "ko-word-fruit-cafe",
    kind: "word",
    order: 4,
    title: { ko: "과일 · 채소 · 카페", en: "Fruit, veggies & cafe" },
    items: makeKoWords([
      ["커피", "coffee"], ["우유", "milk"], ["과일", "fruit"], ["딸기", "strawberry"], ["수박", "watermelon"],
      ["당근", "carrot"], ["감자", "potato"], ["복숭아", "peach"], ["포도", "grape"], ["토마토", "tomato"],
      ["바나나", "banana"], ["오렌지", "orange"], ["레몬", "lemon"], ["자몽", "grapefruit"], ["키위", "kiwi"],
      ["망고", "mango"], ["파인애플", "pineapple"], ["체리", "cherry"], ["블루베리", "blueberry"], ["배", "pear"],
      ["귤", "tangerine"], ["감", "persimmon"], ["자두", "plum"], ["살구", "apricot"], ["석류", "pomegranate"],
      ["고구마", "sweet potato"], ["양파", "onion"], ["마늘", "garlic"], ["대파", "green onion"], ["배추", "napa cabbage"],
      ["무", "radish"], ["시금치", "spinach"], ["상추", "lettuce"], ["오이", "cucumber"], ["호박", "pumpkin"],
      ["가지", "eggplant"], ["버섯", "mushroom"], ["브로콜리", "broccoli"], ["고추", "chili pepper"], ["옥수수", "corn"],
      ["아메리카노", "Americano"], ["라떼", "latte"], ["에스프레소", "espresso"], ["카푸치노", "cappuccino"], ["녹차", "green tea"],
      ["홍차", "black tea"], ["유자차", "citron tea"], ["케이크", "cake"], ["초콜릿", "chocolate"], ["쿠키", "cookie"],
    ]),
  },
  {
    id: "ko-word-place",
    kind: "word",
    order: 5,
    title: { ko: "장소 · 이동", en: "Places & transport" },
    items: makeKoWords([
      ["집", "house"], ["병원", "hospital"], ["은행", "bank"], ["시장", "market"], ["공원", "park"],
      ["도서관", "library"], ["지하철", "subway"], ["버스", "bus"], ["택시", "taxi"], ["카페", "cafe"],
      ["공항", "airport"], ["기차역", "train station"], ["편의점", "convenience store"], ["미술관", "art museum"], ["영화관", "movie theater"],
      ["서점", "bookstore"], ["약국", "pharmacy"], ["우체국", "post office"], ["운동장", "playground"], ["바닷가", "seaside"],
      ["식당", "restaurant"], ["빵집", "bakery"], ["백화점", "department store"], ["마트", "supermarket"], ["미용실", "hair salon"],
      ["세탁소", "laundromat"], ["경찰서", "police station"], ["소방서", "fire station"], ["시청", "city hall"], ["주민센터", "community center"],
      ["대학교", "university"], ["유치원", "kindergarten"], ["어린이집", "daycare"], ["학원", "academy"], ["체육관", "gymnasium"],
      ["수영장", "swimming pool"], ["놀이터", "playground"], ["동물원", "zoo"], ["식물원", "botanical garden"], ["박물관", "museum"],
      ["호텔", "hotel"], ["숙소", "lodging"], ["주차장", "parking lot"], ["주유소", "gas station"], ["횡단보도", "crosswalk"],
      ["신호등", "traffic light"], ["자전거", "bicycle"], ["기차", "train"], ["비행기", "airplane"], ["배", "ship"],
    ]),
  },
];
