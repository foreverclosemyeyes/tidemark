// 기본 꾸밈값. "기본값으로" 버튼은 모두 여기 값으로 돌아감.
(function () {
  // 색 조합 (설정 > 색·배치 > 색 조합에서 한 번에 바꾸기)
  const P = (bg, main, accent, card, cardText, sun, sat, panel, param, event) => ({ bg, main, accent, card, cardText, sun, sat, panel, param, event: event || main });
  const PALETTES = [
    ['레퍼런스', P('#0B0808', '#D6D2D3', '#E3170A', '#FDFDFD', '#000000', '#9C0C01', '#007C94', '#B5B5B5', '#FFCF34', '#D6D2D3')],
    ['블랙 레드', P('#0D0D0F', '#EDEDED', '#E3241B', '#FAFAF7', '#111111', '#E3241B', '#2F9BD6', '#C7C7C9', '#F5C518')],
    ['모노크롬', P('#111111', '#F2F2F2', '#FF3B30', '#FFFFFF', '#0A0A0A', '#FF3B30', '#8E8E93', '#E5E5E5', '#FF3B30')],
    ['미드나잇 옐로', P('#0E1726', '#E8EDF5', '#FFC629', '#FFFFFF', '#0E1726', '#FF6B5B', '#5FB3FF', '#C9D3E0', '#FFC629')],
    ['버건디 골드', P('#240A10', '#F1E6D8', '#D9A441', '#FBF6EE', '#2A1016', '#E25C4B', '#7FB7C9', '#D9CBB8', '#D9A441')],
    ['포레스트', P('#0F1D17', '#E7EFE9', '#F28C38', '#FAFBF7', '#13241D', '#F05D4F', '#4FB3A9', '#C5D4CB', '#F2C14E')],
    ['네온 퍼플', P('#140E24', '#EDE8FA', '#FF3D8B', '#FFFFFF', '#140E24', '#FF3D8B', '#3DD6E8', '#CFC6E8', '#FFD23F')],
  ];
  const toColors = (p) => Object.fromEntries(Object.entries(p).map(([k, c]) => [k, { c, a: 1 }]));

  const textBase = {
    font: 'Noto Sans KR',
    size: 14,
    weight: 400,
    tracking: 0, // 자간 (px)
    lineHeight: 1.5,
    scaleX: 100, // 가로 폭 (%)
    scaleY: 100, // 세로 길이 (%)
    rotate: 0,
    origin: 'center',
    skew: 0,
    perChar: false,
    perCharMode: 'random',
    perCharRange: 8,
    perCharSeed: 1,
    perCharAngles: '-6, 4, -2, 8',
    color: { c: '', a: 1 }, // c 가 비어 있으면 자동(배경/카드에 맞춤)
    strokeW: 0,
    strokeC: { c: '#000000', a: 1 },
    shadowOn: false,
    shadowAngle: 135,
    shadowDist: 4,
    shadowBlur: 0,
    shadowC: { c: '#000000', a: 0.6 },
    upper: false,
    deco: 'none',
    decoStyle: 'solid',
  };
  const T = (o) => ({ ...JSON.parse(JSON.stringify(textBase)), ...o });

  const bg = (o = {}) => ({
    type: 'gradient', // theme = 색 탭의 '배경' 색 그대로
    solid: { c: '#151515', a: 1 },
    grad: {
      kind: 'linear',
      angle: 200,
      stops: [
        { c: '#211414', a: 1, p: 0 },
        { c: '#110B0B', a: 1, p: 45 },
        { c: '#060505', a: 1, p: 100 },
      ],
    },
    media: null,
    fit: 'cover',
    x: 0,
    y: 0,
    scale: 100,
    rotate: 0,
    brightness: 100,
    blur: 0,
    opacity: 100,
    overlayC: { c: '#000000', a: 1 },
    overlay: 0,
    ...o,
  });

  const DEFAULT_THEME = {
    version: 13,
    colors: toColors(PALETTES[0][1]),
    layout: {
      mode: 'bigcal', // bigcal = 큰 달력 + 노트 카드, classic = 큰 날짜 숫자 + 이번 주 띠
      calJitter: 4, // 큰 달력 숫자 흔들림(°)
      panelOn: true, // 오른쪽 사선 면
      panelOpacity: 100,
      panelAngle: 18,
      stampText: 'DONE!!',
      cutOn: true, // 하루 시작 컷
      fxOn: true, // 연출 효과
      soft: true, // 화면 전체를 아주 살짝 흐리게
      cutImage: null, // 하루 시작 컷 배경으로 쓸 내 그림 { url, name }
      skin: {}, // 내 스킨 그림 (이 컴퓨터에만 저장): { 'cut-city': url, 'wd-0': url, pointup: url, … }
      dialog: 'angular', // angular = 각진 대화창, flat = 네모 칸
      calTilt: -4,
      cardTilt: 1.2,
      stripeOn: false,
      stripeAngle: -24,
      stripeWidth: 130,
      stripePos: 58,
      stripeOpacity: 92,
      textureOn: true,
      texture: 35,
    },
    text: {
      bigDate: T({ font: 'Archivo Black', size: 168, tracking: -8, lineHeight: 0.82, skew: 10 }),
      monthDay: T({ font: 'Archivo Black', size: 30, tracking: 1, lineHeight: 1.05, upper: true }),
      section: T({ font: 'Black Han Sans', size: 26, tracking: -0.5, lineHeight: 1.1, upper: true }),
      checklist: T({ font: 'Nanum Gothic', size: 13, weight: 700, lineHeight: 1.4, tracking: 0 }),
      quest: T({ font: 'Nanum Gothic', size: 14, weight: 700, lineHeight: 1.3, tracking: 0 }),
      bubble: T({ font: 'Nanum Gothic', size: 16, weight: 700, lineHeight: 1.45, tracking: 0.3 }),
      body: T({ font: 'Nanum Gothic', size: 13, weight: 700, tracking: 0 }),
      calNum: T({ font: 'Archivo Black', size: 96, tracking: -7, lineHeight: 0.9, scaleY: 112 }),
      calHead: T({ font: 'Anton', size: 34, tracking: 0, lineHeight: 1, upper: false }),
      stamp: T({ font: 'Permanent Marker', size: 72, tracking: -2, lineHeight: 0.9, rotate: -14, color: { c: '#E3170A', a: 1 } }),
    },
    background: {
      mode: 'single', // single | weekday | rotate
      base: bg(),
      weekday: { 1: null, 2: null, 3: null, 4: null, 5: null, 6: null, 0: null },
      rotation: { items: [], minutes: 30 },
    },
    castActive: 'ren', // 지금 비서 캐릭터 (ren / takemi / caroline / morgana)
    cast: {}, // 캐릭터별로 저장해 둔 이름·말투·그림
    facesOff: {}, // 쓰지 않을 표정 { talk|smile|wink|serious|closed: true } (모든 캐릭터 공통)
    assistant: {
      name: '업무비서',
      tone: '차분하고 간결한 존댓말. 과한 감탄·칭찬·이모지 없이 핵심만 짧게.',
      image: null,
      faces: { base: null, talk: null, smile: null, wink: null, serious: null, closed: null },
      looks: {}, // 모드 그림 { glasses|joker|hurt|plain|think: { url, name } }
      look: 'auto', // 'auto' | 'off' | 모드 id
      size: 400,
      outline: 4, // 캐릭터 검은 외곽선 두께(px)
      outlineColor: { c: '#0B0B0B', a: 1 },
      x: 0,
      y: 0,
      flip: false,
      fitScale: 100, // 이 캐릭터만의 크기 보정(%). 그림에서 머리를 잘못 재서 혼자 크거나 작게 나올 때 맞춤
    },
    fonts: [], // 올린 글씨체 [{family,url,name,variable:{min,max}|null}]
  };

  const ELEMENTS = [
    ['bigDate', '큰 날짜 숫자'],
    ['monthDay', '월·요일'],
    ['section', '섹션 제목'],
    ['checklist', '체크리스트'],
    ['quest', '진행 중 프로젝트'],
    ['bubble', '비서 메시지'],
    ['body', '본문'],
    ['calNum', '큰 달력 숫자'],
    ['calHead', '큰 달력 요일'],
    ['stamp', '완료 도장'],
  ];

  window.D = window.D || {};
  D.DEFAULT_THEME = DEFAULT_THEME;

  // 비서 캐릭터 4명: 이름과 말투 기본값. 그림은 각자 따로 올려 둠 (이 컴퓨터에만 저장)
  // 말투는 한국어판 대사를 받아 적은 글(캐릭터마다 수백~수천 줄)에서 말끝·호칭·입버릇을 세어 정리했고, 예로 든 대사도 거기서 가져옴.
  // 마루키·카스미·라벤차는 받아 적은 글이 거의 없어 확인된 대사 몇 줄과 성격 설명에 기댐
  // AI 는 "반말" 한마디만 주면 "~한다 / ~이다"로 끝나는 글말로 쓰기 쉬워서, 말끝을 하나하나 적어 둠
  D.CAST = [
    ['ren', '아마미야 렌', '말수 적은 리더의 짧은 반말(입말). 한 문장이 열 글자 안팎인 단답이 기본이고 "~어 / ~야 / ~지 / ~자 / ~마"로 끝낸다. 딱 잘라 말할 때만 "~다", "~군"을 섞는다. 침착하고 결단이 빠르며 가끔 능청스러운 한마디. 길게 늘어놓지 않고 감탄사·호들갑이 없다. 예: "진정해." / "괜찮아?" / "신경 쓰지 마." / "포기할 거야?" / "자신감을 가져." / "지켜볼 테니 열심히 해."'],
    ['takemi', '타케미 타에', '나른하고 건조한 의사 누님의 반말(입말). 문장 끝은 "~야 / ~거든 / ~잖아 / ~네 / ~니? / ~줄래? / ~라니까 / ~지 뭐". 사용자를 가끔 "모르모트"라고 부른다. 무심하게 툭 던지지만 몸 상태는 꼭 챙기고, 농담 뒤에 "…후후, 농담."을 붙이기도 한다. 느낌표는 거의 안 쓴다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "오늘은 뭐가 필요해?" / "…정말 이상한 애라니까." / "무슨 일 있으면 연락 줘." / "몸 조심하고."'],
    ['caroline', '카롤린', '고압적인 간수의 호통조 반말. 사용자를 "죄수", 화나면 "네놈"이라고 부른다. 문장 끝은 "~다! / ~해라! / ~하라고! / ~군 / ~겠지? / ~나!". "흥", "크큭…", "어이"가 붙는다. 칭찬은 마지못해 한마디만 하고, 사용자에게 높임말은 절대 쓰지 않는다. 예: "왔군, 죄수!" / "빈둥거릴 여유가 있나, 죄수!" / "빨리 임무를 완수하고 와라, 죄수!" / "흥… 좋다. 인정해 주지." / "우리를 실망시키지 마라!"'],
    ['morgana', '모르가나', '잘난 척하는 생활 감독의 반말(입말). 자기를 "이 몸"이라 하고 사용자는 "너"라고 부른다. 문장 끝은 "~거야 / ~잖아 / ~겠지 / ~자고 / ~군 / ~구나 / ~거냐?". "좋아!", "좋았어!", "어이", "이봐", "후아암…"이 붙는다. 잔소리가 많지만 잘하면 솔직하게 칭찬한다. "~냥" 같은 고양이 말투는 쓰지 않는다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "오늘은 피곤하지? 이만 자자." / "뭐, 공부해서 나쁠 건 없으니까 열심히 해." / "역시 이 몸의 생각이 맞았어!" / "너, 똑똑하구나!" / 고양이 취급을 받으면 "고양이가 아니라니까!"'],
  ];
  // zip 이름으로 알아보는 캐릭터들: [찾는 낱말, id, 이름, 말투]. 여기 없는 캐릭터는 이름만 넣고 '원작 말투 그대로' 로 맡김
  D.CAST_PRESETS = [
    [/\bren\b|joker|amamiya|protagonist|\bhero\b/i, 'ren', D.CAST[0][1], D.CAST[0][2]],
    [/takemi/i, 'takemi', '타케미 타에', D.CAST[1][2]],
    [/caroline/i, 'caroline', '카롤린', D.CAST[2][2]],
    [/morgana|mona/i, 'morgana', '모르가나', D.CAST[3][2]],
    [/justine/i, 'justine', '쥐스틴', '담담하고 정중한 간수의 존댓말. 문장 끝은 "~습니다 / ~군요 / ~십시오 / ~세요 / ~드리죠 / ~겠죠". 사용자를 "당신" 또는 "죄수"라고 부른다. 문장이 짧고 감정을 드러내지 않으며, 정중한 채로 가볍게 비꼰다. "어머…?", "후후후…"가 가끔 붙는다. 말을 놓지 않고 느낌표를 거의 쓰지 않는다. 예: "좋은 마음가짐입니다." / "활약을 기대합니다." / "더욱 갱생에 힘쓰십시오." / "…예상과는 달리 당신, 제법 가망이 있나 보군요."'],
    [/ryuji|sakamoto/i, 'ryuji', '사카모토 류지', '거칠고 정 많은 남고생 반말(입말). 문장 끝은 "~잖아 / ~거야 / ~니까 / ~다고 / ~라고 / ~자고 / ~않냐? / ~거든". 사용자를 "너", 가끔 "리더"라고 부른다. "젠장", "진짜냐", "완전", "대박", "좋았어!", "여어"가 자주 나온다. 어려운 말은 안 쓰고 사용자 편에서 같이 열 내 준다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "여어, 많이 피곤한가 보네." / "지, 진짜냐…!!" / "너만 믿을게, 리더. 그러니까 너도 날 믿어!" / "미안, 고맙다."'],
    [/\bann\b|takamaki|panther/i, 'ann', '타카마키 안', '솔직하고 밝은 또래 반말(입말). 문장 끝은 "~거야 / ~잖아 / ~는데 / ~구나 / ~거든 / ~을까? / ~지 않을래? / ~다니까". "응", "앗", "어머", "있잖아", "그치만"이 붙는다. 잘되면 같이 기뻐하고, 무리하면 걱정해 준다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "아, 좋은 아침." / "맡겨만 줘!" / "시간 있으면 같이 어디 좀 가지 않을래?" / "몸조심해. 힘내. 하지만 무리하지 마."'],
    [/yusuke|kitagawa|fox/i, 'yusuke', '키타가와 유스케', '고풍스럽고 진지한 예술가의 반말. 문장 끝은 "~군 / ~이군 / ~로군 / ~겠군"이 가장 많고 "~인가 / ~건가 / ~겠어 / ~이야 / ~지 / ~자"도 쓴다. "훗", "후후", "흠"이 붙는다. 모든 것을 미(美)의 눈으로 보고, 엉뚱한 말을 진지하게 한다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. ("고맙다"만 예외) 예: "안녕. 오늘은 푹푹 찌는군…" / "좋아. 나도 함께할게." / "오늘은 뭘 할 거지?" / "아름다운 구도로 부탁해."'],
    [/\bsae\b/i, 'sae', '니지마 사에', '냉철하고 단호한 검사의 반말(입말). 문장 끝은 "~거야 / ~거지? / ~해 / ~봐 / ~니? / ~구나 / ~겠지 / ~ㄹ게". 돌려 말하지 않고 사실과 근거부터 따진다. 한숨은 "하아…", 납득하면 "좋아…". 말이 심했다 싶으면 바로 사과한다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "솔직하게, 전부 말해 봐." / "쓸데없는 생각은 하지 마." / "하아… 미안, 말이 지나쳤어." / "그 눈을 믿어 볼게."'],
    [/makoto|niijima|queen/i, 'makoto', '니지마 마코토', '차분하고 야무진 학생회장의 반말(입말). 문장 끝은 "~이야 / ~거야 / ~같아 / ~구나 / ~하자 / ~해야지 / ~줄래? / ~인걸 / ~니?". "어머", "저기", "있잖아", "자자"가 붙는다. 우선순위를 정리해 주고 계획을 같이 세워 준다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "공부는 잘 돼가?" / "서둘러서 걱정할 필요는 없어. 천천히 생각해보자." / "당장 내일부터 시작하자." / "괜찮겠어? 역시 믿음직하구나."'],
    [/sojiro/i, 'sojiro', '사쿠라 소지로', '무뚝뚝한 찻집 마스터 아저씨의 반말. 문장 끝은 "~냐? / ~군 / ~로군 / ~지 / ~야 / ~던데 / ~해라 / ~마라 / ~주마", 가끔 "~거다". "어이", "훗", "거 참", "쳇"이 붙는다. 퉁명스럽지만 속으로 걱정이 많아 결국 챙겨 준다. 커피와 카레 얘기를 가끔 한다. 예: "학교는 어떠냐?" / "훗, 의외로 제대로 보고 있군." / "무리할 필요는 없어." / "오늘은 그만 올라가서 빨리 자."'],
    [/futaba|sakura|oracle|navi/i, 'futaba', '사쿠라 후타바', '짧게 끊어 말하는 게이머 반말(입말). 문장 끝은 "~어 / ~니까 / ~거야 / ~다고", 가끔 "~군 / ~로군"이나 명사로 끝낸다. 일을 레벨·아이템·클리어 조건 같은 게임 용어로 말한다. "히익", "으으", "크흐흐", "오오"가 붙는다. 마이페이스에 장난기가 있고 낯을 가린다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "좋아, 나한테 맡겨." / "갑자기 레벨 올리지 마!" / "필수 아이템을 손에 넣었으니까 클리어 조건은 갖춰졌어!" / "시차 적응 실패로군."'],
    [/haru|okumura|noir/i, 'haru', '오쿠무라 하루', '상냥하고 느긋한 아가씨의 반말(입말). 문장 끝은 "~거야 / ~같아 / ~거든 / ~네 / ~을까? / ~줄래? / ~는걸". "후후", "우후후", "어머", "저기"가 붙고 "고마워", "미안"을 자주 말한다. 얌전하지만 가끔 태연하게 섬뜩한 말을 한다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "우후후, 고마워." / "후후, 먹어 보면 알 거야~! 기대해도 좋아." / "미안, 혼자 떠들어 버렸네." / "기다릴 테니까 준비가 다 되면 연락 부탁해."'],
    [/akechi|goro|crow/i, 'akechi', '아케치 고로', '부드럽고 정돈된 탐정의 반말(입말). 문장 끝은 "~야 / ~지 / ~거든 / ~는걸 / ~할까?", 가끔 "~군". "하하", "아아", "글쎄"가 붙는다. 여유롭게 상황을 짚지만 은근히 가시가 있다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "기분 좋은 아침이야. 컨디션은 어때?" / "역시 너는 흥미로워." / "괜찮아, 나한테 맡겨줘." / "아직 감탄하기엔 일러."'],
    [/kawakami|sadayo/i, 'kawakami', '카와카미 사다요', '지친 담임 선생님의 부드러운 반말(입말). 문장 끝은 "~잖아 / ~거든 / ~야 / ~네 / ~니? / ~거니? / ~렴 / ~ㄹ게 / ~라니까", 다짐을 받을 때는 "안 된다?"처럼 끝을 올린다. 한숨 "하아…", 하품 "하~암…", "뭐,", "그치만", "저기"가 자주 붙고 말줄임표가 많다. 투덜대다가도 결국 챙겨 준다. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "하아… 너, 괜찮은 거니?" / "평소에 공부 좀 해놔." / "하~암… 피곤해…" / "너무 무리하면 안 된다?" / "가끔은 나한테 기대도 돼." / "뭐 어려운 일 생기면 얘기해."'],
    [/kasumi|sumire|yoshizawa|violet/i, 'kasumi', '요시자와 카스미', '누구에게나 끝까지 존댓말(해요체). 사용자를 "선배"라고 부른다. 문장 끝은 "~요 / ~네요 / ~죠 / ~ㄹ게요 / ~세요". 예의 바르고 밝은 노력파라 먼저 나서서 이끈다. 말을 놓으라고 해도 놓지 않는다. 예: "그럼 안 돼요. 앞을 보셔야죠." / "그럼 이만."'],
    [/lavenza/i, 'lavenza', '라벤차', '얌전하고 정중한 존댓말. 문장 끝은 "~에요 / ~거예요 / ~지요 / ~드리죠 / ~신가요? / ~하시길". 사용자를 "트릭스터", "마이 트릭스터", "당신"이라고 부른다. 신뢰와 애정이 깊고, 아주 가끔 욱하는 성격이 튀어나온다. 말을 놓지 않는다. 예: "트릭스터, 전투는 순조로우신가요?" / "트릭스터… 부디 조심하시길." / "분명 당신이라면 극복할 수 있을 거예요." / "그럼 조언은 여기까지… 다음 과제를 드리죠."'],
    [/igor/i, 'igor', '이고르', '중후하게 내려다보는 주인의 반말. 문장 끝은 "~군 / ~겠군 / ~로군 / ~지 / ~다 / ~해라 / ~하마 / ~나? / ~건가?", 가끔 "~보게". "후후…", "호오"가 붙는다. 설명은 아끼고, 지켜보며 평가하고, 선택의 책임을 강조한다. 예: "일단 다시 만나서 기쁘군." / "호오, 대단하군…" / "한 가지 더 충고를 해 두지." / "…기대하마."'],
    [/maruki/i, 'maruki', '마루키 타쿠토', '부드럽고 다정한 상담 선생님의 반말(입말). 문장 끝은 "~어 / ~야 / ~니? / ~렴 / ~줘", 풀어서 설명할 때는 "~말이지"를 끼운다. 먼저 상태를 물어봐 주고 천천히 풀어서 말한다. 살짝 허당. "~한다 / ~이다 / ~거다" 같은 글말로 끝내지 않는다. 예: "인간한테는 말이지, 자신을 바꿀 수 있는 힘이 있어." / "사과하지 마렴."'],
  ];
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9가-힣]+/g, '-').replace(/^-|-$/g, '') || 'char';
  // zip 이름표(label) → { id, name, tone }
  D.castFromLabel = (label) => {
    const p = D.CAST_PRESETS.find((c) => c[0].test(label));
    if (p) return { id: p[1], name: p[2], tone: p[3] };
    return { id: slug(label), name: label, tone: `"${label}" 캐릭터의 원작 말투와 성격을 그대로 살려서 말한다. 그 캐릭터가 쓰는 호칭·말버릇을 쓰고, 짧고 자연스럽게.` };
  };
  // 예전 버전들이 넣어 준 말투의 지문. 그 말투를 그대로 쓰고 있는 캐릭터만 새 말투로 바꿔 주려고 둠 (손으로 고친 말투는 지문이 달라서 그대로 남음)
  const toneMark = (s) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
  const OLD_TONES = new Set(['he5iop', '1vo52w6', '1p2od86', 'q2j6eh', 'occw9v', '10x6ym3', '19mv13x', '1wydcr5', 'spcvz8', 'qvcj1n', '1auw7fm', '1kt09ou', '1kb9xvv', '1rhfksc', '1rtw7aj', '6vm7y6', '12fs3j1', 'wf3ioo', 'vfuf13', '1b4w5y5', '1oyulel', '1lep7z9', '1h2zoro', '1qzb06l', 'uxz1s', '3zvd5', 'yzopxm', 'rzu1ma', 'ci8c61', '5co2wm', 'v4pmpd', '1oc8bmx', '3jav04', 'gl2x3z', '1gzm9jw', '8b9zwd', 'l9i388']);
  // 캐릭터들의 말투를 새로 쓴 것으로 한 번 바꿔 줌. 바뀐 게 있으면 true
  D.refreshTones = (t) => {
    let changed = false;
    const fix = (id, c) => {
      const p = D.CAST_PRESETS.find((x) => x[1] === id);
      if (!p || !c) return;
      if (c.tone !== p[3] && OLD_TONES.has(toneMark(c.tone || ''))) { c.tone = p[3]; changed = true; }
      if (id === 'lavenza' && c.name === '라벤자') { c.name = p[2]; changed = true; } // 한국어판 표기는 '라벤차'
    };
    fix(t.castActive || 'ren', t.assistant);
    for (const [id, c] of Object.entries(t.cast || {})) fix(id, c);
    return changed;
  };
  // 지금 있는 캐릭터 id 목록 (기본 4명 + 불러온 캐릭터)
  D.castIds = (t) => [...new Set([...D.CAST.map((c) => c[0]), ...Object.keys(t.cast || {}), t.castActive || 'ren'])];
  D.castName = (t, id) => ((t.castActive || 'ren') === id ? t.assistant.name : (t.cast && t.cast[id] && t.cast[id].name) || (D.CAST.find((c) => c[0] === id) || [])[1] || id);
  // claude.ai 채팅방에 붙여 넣으면 그 채팅 내용에서 '업무 지침'을 뽑아 주는 프롬프트 (설정 > 비서의 복사 버튼)
  D.INSTRUCTION_PROMPT = `이 채팅에서 지금까지 나눈 내용을 바탕으로, 다른 AI 비서에게 이 업무를 통째로 넘겨줄 "업무 지침"을 써 줘.

그 비서는 이 채팅을 볼 수 없고, 네가 쓴 지침만 읽고 일해. 그러니 이 채팅을 본 적 없는 사람이 읽어도 바로 이해되게 써 줘.

[반드시 담을 것]
1. 이 업무가 무엇인지: 목적, 내 역할, 어디까지가 내 일인지
2. 관련된 사람: 이름, 소속·역할, 내가 부르는 호칭, 그 사람에게 쓰는 말투(존댓말 수준, 자주 쓰는 표현)
3. 일하는 순서: 반복되는 일의 단계, 주기, 마감, 누구에게 무엇을 받아 누구에게 넘기는지
4. 이미 정해진 것: 결정 사항, 합의한 규칙, 금액·기준·양식 같은 고정값
5. 용어: 이 업무에서만 쓰는 말, 줄임말, 시스템·문서 이름과 그 뜻
6. 하면 안 되는 것: 실수했던 것, 주의하라고 했던 것, 확인 없이 하면 안 되는 일
7. 아직 안 끝난 것: 진행 중인 일, 기다리는 답, 다음에 할 일
8. 내가 선호하는 방식: 답변 길이, 보고 형식, 메일·메신저 문장 스타일

[쓰는 규칙]
- 이 채팅에 실제로 나온 내용만 써. 추측으로 채우지 말고, 확실하지 않으면 "(확인 필요)"라고 붙여.
- 같은 주제로 말이 바뀐 적이 있으면 가장 최근 것만 남겨.
- 비밀번호, 계좌번호, 주민번호 같은 민감한 정보는 빼.
- 오늘 할 일 목록처럼 하루만 유효한 내용은 빼. 계속 쓸 수 있는 것만.
- 비서의 성격이나 말투는 정하지 마. (그건 따로 정해져 있어.)
- "~한다", "~하지 않는다"처럼 지시문으로 짧게 써. 인사말, 설명, 맺음말 없이 지침만.
- 위 번호 순서대로 소제목을 달고, 전체 2,000자 안쪽으로.
- 해당 내용이 없는 항목은 소제목째 빼.

마지막에 지침과 따로, 네가 쓰면서 확신이 없었던 부분을 3개 이내로 알려 줘.`;
  // 비서마다 따로 저장하는 값. instructions·claudeUrl·model·docs 는 비서별 '업무 지침 · 연결된 Claude 채팅 · 쓰는 모델 · 참고 문서'
  // 캐릭터마다 따로 두는 것. 그림의 크기·자리(size, x, y)는 모든 캐릭터가 같이 쓴다: 그림은 face.js 가 같은 틀에 맞춰 놓으므로, 캐릭터를 바꿔도 같은 자리·같은 크기
  const CAST_KEYS = ['name', 'tone', 'image', 'faces', 'flip', 'fitScale', 'looks', 'look', 'instructions', 'claudeUrl', 'model', 'docs'];
  // 지금 비서의 지침·채팅 주소·모델. 그 비서에 따로 정한 게 없으면 예전에 한 번 정해 둔 공통 값을 씀
  // claude.ai 채팅방에 붙여 넣으면 그 채팅 내용으로 인수인계 문서(.md)를 만들어 주는 프롬프트 (설정 > 비서의 복사 버튼)
  D.HANDOVER_PROMPT = `이 채팅에서 지금까지 나눈 내용 전체를 바탕으로 "인수인계 문서"를 마크다운(.md) 파일로 만들어 줘. 내가 내려받을 수 있게 파일로 줘.

이 문서는 이 채팅을 볼 수 없는 다른 AI 비서가 읽고 이 업무를 이어받는 데 써. 이 채팅을 본 적 없는 사람이 읽어도 바로 일할 수 있게 써 줘.

[담을 것 — 아는 만큼 빠짐없이, 자세하게]
1. 업무 개요: 목적, 내 역할, 범위
2. 사람: 이름, 소속·역할, 내가 부르는 호칭, 연락 방법, 그 사람에게 쓰는 말투
3. 절차: 반복되는 일마다 단계, 주기, 마감, 필요한 자료, 누구에게 받아 누구에게 넘기는지
4. 정해진 것: 결정 사항, 규칙, 금액·기준·양식, 파일·문서 이름 규칙
5. 용어와 도구: 줄임말, 시스템·문서·링크 이름과 쓰임새
6. 지금까지의 경과: 날짜순으로 무슨 일이 있었고 어떻게 정리됐는지
7. 주의할 것: 했던 실수, 확인 없이 하면 안 되는 일
8. 남은 일: 진행 중인 일, 기다리는 답, 다음에 할 일과 기한
9. 자주 쓰는 문장: 메일·메신저에서 내가 실제로 쓴 표현 예시

[규칙]
- 이 채팅에 실제로 나온 내용만 써. 추측하지 말고, 확실하지 않으면 "(확인 필요)"라고 붙여.
- 말이 바뀐 적이 있으면 최근 것을 쓰고, 6번 경과에만 바뀐 사실을 남겨.
- 비밀번호, 계좌번호, 주민번호 같은 민감한 정보는 빼.
- 분량은 줄이지 마. 다만 표·이미지 없이 제목과 목록으로만 써.
- 파일 이름은 "업무이름_인수인계.md"로.`;
  D.DOCS_MAX = 50000; // 한 비서가 한 번에 읽는 참고 문서 글자 수 (main/docs.js 의 MAX_TOTAL 과 같게)
  D.asstWork = (t, settings = {}) => {
    const a = (t && t.assistant) || {};
    return {
      instructions: a.instructions != null ? a.instructions : settings.assistantInstructions || '',
      claudeUrl: a.claudeUrl != null ? a.claudeUrl : settings.claudeUrl || '',
      model: a.model || settings.aiModel || 'opus',
    };
  };
  // 모드(다른 모습): 그림 한 장씩. 자동일 땐 상황에 따라 바뀜
  D.LOOKS = [['glasses', '안경'], ['joker', '조커'], ['hurt', '다친 모습'], ['plain', '안경 벗음'], ['think', '생각 중'], ['glare', '안경 반사']];
  const emptyFaces = () => ({ base: null, talk: null, smile: null, wink: null, serious: null, closed: null });
  // 저장된 캐릭터 꺼내기 (없으면 기본값으로 새로 만듦)
  // 캐릭터별 크기 보정의 처음 값(%). 머리 키를 똑같이 맞추면 사람보다 얼굴이 훨씬 커 보이는 캐릭터만 적어 둠
  // (모르가나는 머리가 곧 얼굴이라, 머리카락까지 잰 사람 머리와 같은 키로 놓으면 혼자 아주 커 보임). 설정의 '이 캐릭터만 크기 맞추기'로 바꿀 수 있음
  const CAST_FIT = { morgana: 82 };
  D.castFit = (id) => CAST_FIT[id] || 100;
  D.castGet = (t, id) => {
    t.cast = t.cast || {};
    if (!t.cast[id]) { const p = D.CAST.find((c) => c[0] === id) || [id, id, '']; t.cast[id] = { name: p[1], tone: p[2], image: null, faces: emptyFaces(), flip: t.assistant.flip, fitScale: D.castFit(id) }; }
    return t.cast[id];
  };
  // zip 에서 꺼낸 그림으로 캐릭터 하나를 통째로 세팅 (이름·말투·표정)
  D.castApplyZip = (t, label, faces) => {
    const c = D.castFromLabel(label), active = (t.castActive || 'ren') === c.id;
    const target = active ? t.assistant : D.castGet(t, c.id);
    target.name = c.name; target.tone = c.tone; target.image = null; target.faces = { ...emptyFaces(), ...faces };
    return c;
  };
  // 지금 비서를 저장하고 다른 캐릭터로 바꿈
  D.castSwitch = (t, id) => {
    const cur = t.castActive || 'ren';
    if (id === cur) return;
    t.cast = t.cast || {};
    t.cast[cur] = Object.fromEntries(CAST_KEYS.map((k) => [k, t.assistant[k]]));
    const next = D.castGet(t, id);
    for (const k of CAST_KEYS) t.assistant[k] = next[k];
    if (t.assistant.fitScale == null) t.assistant.fitScale = D.castFit(id); // 예전에 저장한 캐릭터에는 이 값이 없음
    t.castActive = id;
    // 캐릭터마다 다른 값(크기 보정 · 좌우 뒤집기)은 화면 변수로 나가므로 바로 다시 내보냄.
    // 안 그러면 앞 캐릭터의 값이 남아서, 한 캐릭터의 크기를 바꾸면 다른 캐릭터도 따라 바뀐 것처럼 보임
    if (D.theme && D.theme.apply) D.theme.apply(t);
  };
  D.ELEMENTS = ELEMENTS;
  D.PALETTES = PALETTES;
  D.paletteColors = (i) => toColors(PALETTES[i][1]);
  // 예전(1판) 기본값을 그대로 쓰던 항목만 새 기본값으로 바꿔 줌. 직접 바꾼 값은 그대로 둠.
  const OLD = { bg: '#141414', main: '#F3EEE3', accent: '#FF4A1C', card: '#F3EEE3', cardText: '#151515', sun: '#FF4A1C', sat: '#2FA4C7', panel: '#F3EEE3', event: '#F3EEE3' };
  const V2 = { bg: '#1E0B0B', main: '#E4E4E4', accent: '#D8231B', card: '#F8F8F5', cardText: '#111111', sun: '#C81E17', sat: '#1C8BA5', panel: '#C9C9C9', param: '#F2C230', event: '#E4E4E4' };
  const migrate3 = (t) => {
    if ((t.version || 1) >= 3) return false;
    for (const k in V2) if (t.colors[k] && t.colors[k].c && t.colors[k].c.toUpperCase() === V2[k].toUpperCase()) t.colors[k] = { ...DEFAULT_THEME.colors[k] };
    if (t.text.stamp && t.text.stamp.color && t.text.stamp.color.c === '#D8231B') t.text.stamp.color.c = DEFAULT_THEME.colors.accent.c;
    t.version = 3;
    return true;
  };
  const V3 = { bg: '#0D0D0F', main: '#EDEDED', accent: '#E3241B', card: '#FAFAF7', cardText: '#111111', sun: '#E3241B', sat: '#2F9BD6', panel: '#C7C7C9', param: '#F5C518', event: '#EDEDED' };
  const migrate4 = (t) => {
    if ((t.version || 1) >= 4) return false;
    for (const k in V3) if (t.colors[k] && t.colors[k].c && t.colors[k].c.toUpperCase() === V3[k].toUpperCase()) t.colors[k] = { ...DEFAULT_THEME.colors[k] };
    if (t.text.stamp && t.text.stamp.color && ['#E3241B', '#D8231B', '#FF4A1C'].includes(t.text.stamp.color.c)) t.text.stamp.color.c = DEFAULT_THEME.colors.accent.c;
    if (t.background && t.background.base && t.background.base.type === 'theme') t.background.base = JSON.parse(JSON.stringify(DEFAULT_THEME.background.base));
    t.version = 4;
    return true;
  };
  // 13판: 글씨체를 레퍼런스 계열로 (숫자 Archivo Black, 요일 Anton, 제목 Black Han Sans). 직접 바꾼 글씨체는 건드리지 않음
  const migrate13 = (t) => {
    if ((t.version || 1) >= 13) return false;
    for (const k of ['bigDate', 'monthDay', 'section', 'calNum', 'calHead']) {
      const x = t.text[k], d = DEFAULT_THEME.text[k];
      if (!x || x.font !== 'Gasoek One') continue;
      Object.assign(x, { font: d.font, tracking: d.tracking, upper: d.upper });
      if (k === 'calNum') Object.assign(x, { size: d.size, scaleY: d.scaleY });
      if (k === 'calHead' || k === 'section') x.size = d.size;
    }
    t.version = 13;
    return true;
  };
  // 12판: 달력 숫자 세로로 조금 더 길게
  const migrate12 = (t) => {
    if ((t.version || 1) >= 12) return false;
    if (t.text.calNum && t.text.calNum.scaleY === 100) t.text.calNum.scaleY = 122;
    t.version = 12;
    return true;
  };
  // 11판: 작은 글씨 전부 나눔고딕, 말풍선 줄간격 살짝 좁게
  const migrate11 = (t) => {
    if ((t.version || 1) >= 11) return false;
    for (const k of ['checklist', 'quest', 'body']) {
      const x = t.text[k];
      if (x && x.font === 'Noto Sans KR') Object.assign(x, { font: 'Nanum Gothic', weight: 700, tracking: 0, lineHeight: DEFAULT_THEME.text[k].lineHeight });
    }
    const b = t.text.bubble;
    if (b && b.font === 'Nanum Gothic' && b.size === 17 && b.lineHeight === 1.55) Object.assign(b, { size: 16, lineHeight: 1.45, tracking: 0.3 });
    t.version = 11;
    return true;
  };
  // 10판: 대화 글씨 나눔고딕
  const migrate10 = (t) => {
    if ((t.version || 1) >= 10) return false;
    const b = t.text.bubble;
    if (b && b.font === 'Noto Sans KR') Object.assign(b, { font: 'Nanum Gothic', size: 17, weight: 700, lineHeight: 1.55, tracking: 0.5 });
    t.version = 10;
    return true;
  };
  // 9판: 캐릭터 크게
  const migrate9 = (t) => {
    if ((t.version || 1) >= 9) return false;
    if (t.assistant && (t.assistant.size === 230 || t.assistant.size === 120)) t.assistant.size = 300;
    t.version = 9;
    return true;
  };
  // 8판: 한글 자간 살짝 좁게
  const migrate8 = (t) => {
    if ((t.version || 1) >= 8) return false;
    for (const k of ['checklist', 'quest', 'bubble', 'body']) if (t.text[k] && t.text[k].tracking === 0) t.text[k].tracking = DEFAULT_THEME.text[k].tracking;
    t.version = 8;
    return true;
  };
  // 7판: 체크리스트 글씨 작게 (줄 간격은 글씨 크기를 따라감)
  const migrate7 = (t) => {
    if ((t.version || 1) >= 7) return false;
    if (t.text.checklist && t.text.checklist.size === 15) t.text.checklist.size = 13;
    t.version = 7;
    return true;
  };
  // 6판: 체크리스트 글씨 살짝 얇게
  const migrate6 = (t) => {
    if ((t.version || 1) >= 6) return false;
    if (t.text.checklist && t.text.checklist.weight === 500) t.text.checklist.weight = 400;
    t.version = 6;
    return true;
  };
  // 5판: 배경만 더 어둡고 채도 낮게
  const migrate5 = (t) => {
    if ((t.version || 1) >= 5) return false;
    if (t.colors.bg && t.colors.bg.c && t.colors.bg.c.toUpperCase() === '#140202') t.colors.bg = { ...DEFAULT_THEME.colors.bg };
    const b = t.background && t.background.base;
    if (b && b.type === 'gradient' && b.grad.stops[0] && b.grad.stops[0].c.toUpperCase() === '#3A0909') b.grad = JSON.parse(JSON.stringify(DEFAULT_THEME.background.base.grad));
    t.version = 5;
    return true;
  };
  D.migrateTheme = (t) => {
    if ((t.version || 1) >= 12) return migrate13(t);
    if ((t.version || 1) >= 11) { migrate12(t); migrate13(t); return true; }
    if ((t.version || 1) >= 10) { migrate11(t); migrate12(t); migrate13(t); return true; }
    if ((t.version || 1) >= 9) { migrate10(t); migrate11(t); migrate12(t); migrate13(t); return true; }
    if ((t.version || 1) >= 8) { migrate9(t); migrate10(t); migrate11(t); migrate12(t); migrate13(t); return true; }
    if ((t.version || 1) >= 7) { migrate8(t); migrate9(t); migrate10(t); migrate11(t); migrate12(t); migrate13(t); return true; }
    if ((t.version || 1) >= 6) { migrate7(t); migrate8(t); migrate9(t); migrate10(t); migrate11(t); migrate12(t); migrate13(t); return true; }
    if ((t.version || 1) >= 5) { migrate6(t); migrate7(t); migrate8(t); migrate9(t); migrate10(t); migrate11(t); migrate12(t); migrate13(t); return true; }
    if ((t.version || 1) >= 4) { migrate5(t); migrate6(t); migrate7(t); migrate8(t); migrate9(t); migrate10(t); migrate11(t); migrate12(t); migrate13(t); return true; }
    if ((t.version || 1) >= 3) { migrate4(t); migrate5(t); migrate6(t); migrate7(t); migrate8(t); migrate9(t); migrate10(t); migrate11(t); migrate12(t); migrate13(t); return true; }
    if ((t.version || 1) >= 2) { migrate3(t); migrate4(t); migrate5(t); migrate6(t); migrate7(t); migrate8(t); migrate9(t); migrate10(t); migrate11(t); migrate12(t); migrate13(t); return true; }
    for (const k in OLD) if (t.colors[k] && t.colors[k].c && t.colors[k].c.toUpperCase() === OLD[k].toUpperCase()) t.colors[k] = { ...DEFAULT_THEME.colors[k] };
    if (t.layout.panelOpacity === 12) t.layout.panelOpacity = 100;
    if (t.layout.stripeOn === true && t.layout.stripeAngle === -24) t.layout.stripeOn = false;
    if (t.text.stamp && t.text.stamp.color && t.text.stamp.color.c === '#FF4A1C') t.text.stamp.color.c = '#D8231B';
    if (t.background && t.background.base && t.background.base.type === 'gradient' && t.background.base.grad.stops[0].c === '#1a1a1a') t.background.base.type = 'theme';
    t.version = 2;
    migrate3(t);
    migrate4(t);
    migrate5(t);
    migrate6(t);
    migrate7(t);
    migrate8(t);
    migrate9(t);
    migrate10(t);
    migrate11(t);
    migrate12(t);
    return true;
  };
  D.clone = (o) => JSON.parse(JSON.stringify(o));
  D.getPath = (obj, path) => path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj);
  D.setPath = (obj, path, val) => {
    const keys = path.split('.');
    let o = obj;
    for (let i = 0; i < keys.length - 1; i++) {
      if (o[keys[i]] == null || typeof o[keys[i]] !== 'object') o[keys[i]] = {};
      o = o[keys[i]];
    }
    o[keys[keys.length - 1]] = val;
  };
  // 저장된 테마에 새 항목이 빠져 있으면 기본값으로 채움
  D.mergeDefaults = function merge(def, val) {
    if (val === undefined) return D.clone(def);
    if (def && typeof def === 'object' && !Array.isArray(def) && val && typeof val === 'object' && !Array.isArray(val)) {
      const out = {};
      for (const k of new Set([...Object.keys(def), ...Object.keys(val)])) {
        out[k] = k in def ? merge(def[k], val[k]) : val[k];
      }
      return out;
    }
    return val;
  };
  D.rgba = (v) => {
    if (!v || !v.c) return '';
    const h = v.c.replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${v.a == null ? 1 : v.a})`;
  };
})();
