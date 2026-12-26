import { Language } from '../context/ThemeContext';

export interface PromoLocaleCopy {
  ui: {
    modalTitle: string;
    play: string;
    pause: string;
    restart: string;
    mute: string;
    unmute: string;
    modelSelectTitle: string;
    modelLoading: string;
    modelReady: (count: number) => string;
    modelPreviewFallback: string;
    heroButton: string;
    closeLabel: string;
    enterSite: string;
  };
  sceneLabels: [string, string, string, string, string, string];
  scene1: {
    line1: string;
    line2: string;
    kicker: string;
  };
  scene2: {
    problems: [string, string, string];
    statSubtitle: string;
    statKeys: [string, string, string];
  };
  scene3: {
    captionBuild: string;
    captionExplode: string;
    captionColor: string;
    captionMono: string;
    captionWire: string;
    explodeLabel: (pct: number) => string;
    partsSuffix: (count: number) => string;
    loadingBadge: string;
    defaultFileLabel: string;
  };
  scene4: {
    slides: [
      { title: string; desc: string },
      { title: string; desc: string },
      { title: string; desc: string },
    ];
    slide3Tags: [string, string, string];
  };
  scene5: {
    headline: string;
    subline: string;
    footer: string;
    defaultLabels: [string, string, string];
  };
  scene6: {
    headline: string;
    subline: string;
    cta: string;
  };
}

export const PROMO_TRANSLATIONS: Record<Language, PromoLocaleCopy> = {
  ko: {
    ui: {
      modalTitle: '배지훈 · WRO 2026 포트폴리오 소개',
      play: '재생',
      pause: '일시정지',
      restart: '처음부터',
      mute: '음소거',
      unmute: '소리 켜기',
      modelSelectTitle: 'WRO 2026 3D 모델 선택',
      modelLoading: 'WRO 2026 3D 모델 불러오는 중...',
      modelReady: (n) => `WRO 2026 실제 3D 적용 (${n}개 부품)`,
      modelPreviewFallback: 'WRO 2026 미리보기 이미지 사용 중',
      heroButton: '소개 영상',
      closeLabel: '닫기',
      enterSite: '사이트 입장',
    },
    sceneLabels: ['인트로', '설계 역량', '3D 구조', '핵심 기술', 'WRO 2026', '엔딩'],
    scene1: {
      line1: '직접 설계한 로봇,',
      line2: '내 WRO 2026 기록.',
      kicker: '배지훈  ·  K.F.C. CODE CHASER  ·  WRO 2026',
    },
    scene2: {
      problems: ['단순한 결과만', '보여주던 포트폴리오', '한계가 있는 기록'],
      statSubtitle: '내 WRO 2026 로봇을 이루는 표준 부품 아키텍처',
      statKeys: ['FORMAT', 'CACHE', 'STREAM'],
    },
    scene3: {
      captionBuild: '내가 설계한 WRO 2026 기구 · 단계별 조립 구조',
      captionExplode: '핵심 메커니즘을 드러내는 3D 분해 설계도',
      captionColor: '실제 SPIKE / Technic ABS 재질 구현',
      captionMono: '구조에만 집중한 흑백 엔지니어링 뷰',
      captionWire: '정밀도를 검증한 CAD 와이어프레임',
      explodeLabel: (pct) => `분해 ${pct}%`,
      partsSuffix: (n) => `  ·  ${n}개 부품`,
      loadingBadge: 'WRO 2026 3D 불러오는 중...',
      defaultFileLabel: 'WRO_2026_ROBOT.io',
    },
    scene4: {
      slides: [
        {
          title: '부품 단위 정밀 설계 관리',
          desc: '사용한 모든 부품 번호 · 수량 · 조립 단계를 직접 정리했습니다',
        },
        {
          title: '다각도 구조 검증',
          desc: 'ISO · FRONT · TOP · SIDE 시점으로 간섭과 무게중심을 확인했습니다',
        },
        {
          title: '설계부터 코드까지 직접 구현',
          desc: 'Studio 2.0 원본 .io 추출부터 웹 3D 아카이브까지 직접 구축했습니다',
        },
      ],
      slide3Tags: ['WRO 2026', 'STUDIO 2.0', 'WEB 3D'],
    },
    scene5: {
      headline: 'WRO 2026의 모든 도전을 한곳에.',
      subline: '로봇 설계 · 연구 일지 · 주행 코드 · 경기 기록',
      footer: '배지훈 · K.F.C. Code Chaser — WRO 2026 엔지니어링 포트폴리오',
      defaultLabels: ['WRO 2026 ROBOT', '3D CAD ARCHIVE', 'FIELD RECORD'],
    },
    scene6: {
      headline: '직접 설계하고, 코드로 증명합니다.',
      subline: '배지훈  ·  K.F.C. CODE CHASER',
      cta: 'WRO 2026 PORTFOLIO',
    },
  },
  en: {
    ui: {
      modalTitle: 'Jihoon Bae · WRO 2026 Portfolio Film',
      play: 'Play',
      pause: 'Pause',
      restart: 'Restart',
      mute: 'Mute',
      unmute: 'Unmute',
      modelSelectTitle: 'Select WRO 2026 3D model',
      modelLoading: 'Loading WRO 2026 3D model...',
      modelReady: (n) => `WRO 2026 Live 3D (${n} parts)`,
      modelPreviewFallback: 'Using WRO 2026 preview image',
      heroButton: 'Intro Film',
      closeLabel: 'Close',
      enterSite: 'Enter Site',
    },
    sceneLabels: ['INTRO', 'ENGINEERING', '3D BUILD', 'CAPABILITY', 'WRO 2026', 'OUTRO'],
    scene1: {
      line1: 'Built by my hands,',
      line2: 'My WRO 2026 robot.',
      kicker: 'JIHOON BAE  ·  K.F.C. CODE CHASER  ·  WRO 2026',
    },
    scene2: {
      problems: ['Result-only slides', 'Static flat photos', 'Missing the process'],
      statSubtitle: 'Standard part architecture behind my WRO 2026 build',
      statKeys: ['FORMAT', 'CACHE', 'STREAM'],
    },
    scene3: {
      captionBuild: 'My WRO 2026 chassis — step-by-step assembly',
      captionExplode: 'Exploded architecture revealing every mechanism',
      captionColor: 'Authentic SPIKE / Technic ABS shading',
      captionMono: 'Monochrome engineering clarity',
      captionWire: 'CAD wireframe precision check',
      explodeLabel: (pct) => `EXPLODE ${pct}%`,
      partsSuffix: (n) => `  ·  ${n} PARTS`,
      loadingBadge: 'LOADING WRO 2026 3D...',
      defaultFileLabel: 'WRO_2026_ROBOT.io',
    },
    scene4: {
      slides: [
        {
          title: 'Part-Level BOM Discipline',
          desc: 'Every part ID, count, and assembly step documented by me',
        },
        {
          title: 'Multi-Angle Validation',
          desc: 'Verified clearances and balance across ISO, Front, Top, and Side views',
        },
        {
          title: 'Designed & Coded End-to-End',
          desc: 'From Studio 2.0 CAD to this custom browser 3D engineering archive',
        },
      ],
      slide3Tags: ['WRO 2026', 'STUDIO 2.0', 'WEB 3D'],
    },
    scene5: {
      headline: 'Every WRO 2026 milestone in one place.',
      subline: 'CAD Design · Research Log · Control Code · Match Review',
      footer: 'Jihoon Bae · K.F.C. Code Chaser — WRO 2026 Engineering Portfolio',
      defaultLabels: ['WRO 2026 ROBOT', '3D CAD ARCHIVE', 'FIELD RECORD'],
    },
    scene6: {
      headline: 'Designed by me. Proven by code.',
      subline: 'JIHOON BAE  ·  K.F.C. CODE CHASER',
      cta: 'WRO 2026 PORTFOLIO',
    },
  },
  ja: {
    ui: {
      modalTitle: 'K.F.C. Code Chaser · WRO 2026 紹介映像',
      play: '再生',
      pause: '一時停止',
      restart: '最初から',
      mute: 'ミュート',
      unmute: '音声オン',
      modelSelectTitle: 'WRO 2026 3Dモデルを選択',
      modelLoading: 'WRO 2026 3Dモデル読み込み中...',
      modelReady: (n) => `WRO 2026 3D適用済み (${n}部品)`,
      modelPreviewFallback: 'WRO 2026 プレビュー画像を使用中',
      heroButton: '紹介映像',
      closeLabel: '閉じる',
      enterSite: 'サイトへ',
    },
    sceneLabels: ['イントロ', '設計力', '3D構造', '技術詳細', 'WRO 2026', 'エンディング'],
    scene1: {
      line1: '自ら設計した機体、',
      line2: '私のWRO 2026記録。',
      kicker: 'JIHOON BAE  ·  K.F.C. CODE CHASER  ·  WRO 2026',
    },
    scene2: {
      problems: ['結果だけのポートフォリオ', '平面写真だけの記録', '見えない開発プロセス'],
      statSubtitle: '私のWRO 2026ロボットを支える標準パーツ構造',
      statKeys: ['FORMAT', 'CACHE', 'STREAM'],
    },
    scene3: {
      captionBuild: '自ら組んだWRO 2026機構・段階別アセンブリ',
      captionExplode: '内部機構を示す3D分解ビュー',
      captionColor: 'SPIKE / Technic ABS質感レンダリング',
      captionMono: '構造に集中するモノクロ解析モード',
      captionWire: '精度を検証したCADワイヤーフレーム',
      explodeLabel: (pct) => `分解 ${pct}%`,
      partsSuffix: (n) => `  ·  ${n}部品`,
      loadingBadge: 'WRO 2026 3D 読み込み中...',
      defaultFileLabel: 'WRO_2026_ROBOT.io',
    },
    scene4: {
      slides: [
        {
          title: '部品単位の精密BOM管理',
          desc: '全パーツ番号・数量・組立ステップを自ら整理',
        },
        {
          title: '多角的な機構検証',
          desc: 'ISO・正面・上面・側面から干渉と重心を確認',
        },
        {
          title: '設計からコードまで一貫開発',
          desc: 'Studio 2.0設計データからWeb 3Dアーカイブまで自作',
        },
      ],
      slide3Tags: ['WRO 2026', 'STUDIO 2.0', 'WEB 3D'],
    },
    scene5: {
      headline: 'WRO 2026の全挑戦を、ひとつの場所に。',
      subline: '機体設計 · 研究ログ · 制御コード · 大会記録',
      footer: 'Jihoon Bae · K.F.C. Code Chaser — WRO 2026 Engineering Portfolio',
      defaultLabels: ['WRO 2026 ROBOT', '3D CAD ARCHIVE', 'FIELD RECORD'],
    },
    scene6: {
      headline: '自ら設計し、コードで証明する。',
      subline: 'JIHOON BAE  ·  K.F.C. CODE CHASER',
      cta: 'WRO 2026 PORTFOLIO',
    },
  },
  zh: {
    ui: {
      modalTitle: 'K.F.C. Code Chaser · WRO 2026 个人作品集',
      play: '播放',
      pause: '暂停',
      restart: '重新播放',
      mute: '静音',
      unmute: '开启声音',
      modelSelectTitle: '选择 WRO 2026 3D 模型',
      modelLoading: '正在加载 WRO 2026 3D 模型...',
      modelReady: (n) => `已加载 WRO 2026 真实 3D (${n} 个零件)`,
      modelPreviewFallback: '当前使用 WRO 2026 预览图',
      heroButton: '介绍视频',
      closeLabel: '关闭',
      enterSite: '进入网站',
    },
    sceneLabels: ['开场', '工程实力', '3D 结构', '核心技术', 'WRO 2026', '结尾'],
    scene1: {
      line1: '亲手设计的机器人，',
      line2: '我的 WRO 2026 档案。',
      kicker: 'JIHOON BAE  ·  K.F.C. CODE CHASER  ·  WRO 2026',
    },
    scene2: {
      problems: ['只展示结果的作品集', '静态的平面照片', '看不见的研发过程'],
      statSubtitle: '构成我的 WRO 2026 机器人的标准零件库架构',
      statKeys: ['FORMAT', 'CACHE', 'STREAM'],
    },
    scene3: {
      captionBuild: '我设计的 WRO 2026 结构 · 分步装配展示',
      captionExplode: '展现核心传动机构的 3D 爆炸图',
      captionColor: '真实 SPIKE / Technic ABS 材质渲染',
      captionMono: '专注结构逻辑的黑白工程视图',
      captionWire: '用于精度校验的 CAD 线框模式',
      explodeLabel: (pct) => `爆炸图 ${pct}%`,
      partsSuffix: (n) => `  ·  ${n} 个零件`,
      loadingBadge: '正在加载 WRO 2026 3D...',
      defaultFileLabel: 'WRO_2026_ROBOT.io',
    },
    scene4: {
      slides: [
        {
          title: '零件级 BOM 精确管理',
          desc: '每一颗零件编号、数量与装配步骤都由我系统整理',
        },
        {
          title: '多视角结构校验',
          desc: '通过 ISO / 正视 / 俯视 / 侧视全面检查干涉与重心',
        },
        {
          title: '从设计到代码独立实现',
          desc: '从 Studio 2.0 原始建模到网页端 3D 工程档案亲手构建',
        },
      ],
      slide3Tags: ['WRO 2026', 'STUDIO 2.0', 'WEB 3D'],
    },
    scene5: {
      headline: 'WRO 2026 的每一次突破都在这里。',
      subline: '机械设计 · 研究日志 · 控制代码 · 赛场复盘',
      footer: 'Jihoon Bae · K.F.C. Code Chaser — WRO 2026 工程作品集',
      defaultLabels: ['WRO 2026 ROBOT', '3D CAD ARCHIVE', 'FIELD RECORD'],
    },
    scene6: {
      headline: '我来设计，用代码证明。',
      subline: 'JIHOON BAE  ·  K.F.C. CODE CHASER',
      cta: 'WRO 2026 PORTFOLIO',
    },
  },
  es: {
    ui: {
      modalTitle: 'Jihoon Bae · Portafolio WRO 2026',
      play: 'Reproducir',
      pause: 'Pausar',
      restart: 'Reiniciar',
      mute: 'Silenciar',
      unmute: 'Activar audio',
      modelSelectTitle: 'Seleccionar modelo 3D WRO 2026',
      modelLoading: 'Cargando modelo 3D WRO 2026...',
      modelReady: (n) => `3D real WRO 2026 (${n} piezas)`,
      modelPreviewFallback: 'Usando vista previa WRO 2026',
      heroButton: 'Video',
      closeLabel: 'Cerrar',
      enterSite: 'Entrar',
    },
    sceneLabels: ['INICIO', 'INGENIERÍA', 'MODELO 3D', 'DETALLE', 'WRO 2026', 'CIERRE'],
    scene1: {
      line1: 'Diseñado por mí,',
      line2: 'Mi robot WRO 2026.',
      kicker: 'JIHOON BAE  ·  K.F.C. CODE CHASER  ·  WRO 2026',
    },
    scene2: {
      problems: ['Solo resultados', 'Fotos estáticas', 'Sin proceso visible'],
      statSubtitle: 'Arquitectura estándar de mi robot WRO 2026',
      statKeys: ['FORMAT', 'CACHE', 'STREAM'],
    },
    scene3: {
      captionBuild: 'Mi chasis WRO 2026 · ensamblaje paso a paso',
      captionExplode: 'Vista explosionada de cada mecanismo',
      captionColor: 'Acabado real SPIKE / Technic ABS',
      captionMono: 'Claridad técnica en monocromo',
      captionWire: 'Verificación de precisión CAD',
      explodeLabel: (pct) => `EXPLOSIÓN ${pct}%`,
      partsSuffix: (n) => `  ·  ${n} PIEZAS`,
      loadingBadge: 'CARGANDO 3D WRO 2026...',
      defaultFileLabel: 'WRO_2026_ROBOT.io',
    },
    scene4: {
      slides: [
        {
          title: 'Control BOM por pieza',
          desc: 'Cada referencia, cantidad y paso documentados por mí',
        },
        {
          title: 'Validación multiángulo',
          desc: 'Revisiones ISO, Frontal, Superior y Lateral de holguras y balance',
        },
        {
          title: 'Diseño y código propios',
          desc: 'De Studio 2.0 CAD a este archivo 3D hecho por mí en la web',
        },
      ],
      slide3Tags: ['WRO 2026', 'STUDIO 2.0', 'WEB 3D'],
    },
    scene5: {
      headline: 'Todo mi recorrido WRO 2026 en un solo lugar.',
      subline: 'Diseño CAD · Diario · Código · Competencia',
      footer: 'Jihoon Bae · K.F.C. Code Chaser — Portafolio WRO 2026',
      defaultLabels: ['WRO 2026 ROBOT', '3D CAD ARCHIVE', 'FIELD RECORD'],
    },
    scene6: {
      headline: 'Diseñado por mí. Probado con código.',
      subline: 'JIHOON BAE  ·  K.F.C. CODE CHASER',
      cta: 'WRO 2026 PORTFOLIO',
    },
  },
  de: {
    ui: {
      modalTitle: 'Jihoon Bae · WRO 2026 Portfolio',
      play: 'Abspielen',
      pause: 'Pause',
      restart: 'Neu starten',
      mute: 'Stumm',
      unmute: 'Ton an',
      modelSelectTitle: 'WRO 2026 3D-Modell wählen',
      modelLoading: 'WRO 2026 3D-Modell wird geladen...',
      modelReady: (n) => `WRO 2026 Echtes 3D (${n} Teile)`,
      modelPreviewFallback: 'WRO 2026 Vorschaubild aktiv',
      heroButton: 'Vorstellung',
      closeLabel: 'Schließen',
      enterSite: 'Zur Seite',
    },
    sceneLabels: ['INTRO', 'TECHNIK', '3D-BAU', 'DETAILS', 'WRO 2026', 'ENDE'],
    scene1: {
      line1: 'Selbst konstruiert,',
      line2: 'Mein WRO 2026 Roboter.',
      kicker: 'JIHOON BAE  ·  K.F.C. CODE CHASER  ·  WRO 2026',
    },
    scene2: {
      problems: ['Nur Ergebnisse zeigen', 'Statische Einzelfotos', 'Kein Entwicklungsweg'],
      statSubtitle: 'Standard-Bauteile meines WRO 2026 Systems',
      statKeys: ['FORMAT', 'CACHE', 'STREAM'],
    },
    scene3: {
      captionBuild: 'Mein WRO 2026 Chassis · Schritt-für-Schritt-Aufbau',
      captionExplode: 'Explosionsansicht der inneren Mechanik',
      captionColor: 'Echte SPIKE / Technic ABS-Materialien',
      captionMono: 'Monochrome Ingenieuransicht',
      captionWire: 'CAD-Drahtgitter zur Präzisionsprüfung',
      explodeLabel: (pct) => `EXPLOSION ${pct}%`,
      partsSuffix: (n) => `  ·  ${n} TEILE`,
      loadingBadge: 'WRO 2026 3D LÄDT...',
      defaultFileLabel: 'WRO_2026_ROBOT.io',
    },
    scene4: {
      slides: [
        {
          title: 'Präzise Stücklisten-Disziplin',
          desc: 'Jede Teilenummer, Menge und Baustufe selbst erfasst',
        },
        {
          title: 'Mehrwinkel-Prüfung',
          desc: 'Abstände und Schwerpunkt in ISO, Front, Top und Side geprüft',
        },
        {
          title: 'Konstruktion & Code aus einer Hand',
          desc: 'Von Studio 2.0 CAD bis zu diesem Web-3D-Archiv selbst entwickelt',
        },
      ],
      slide3Tags: ['WRO 2026', 'STUDIO 2.0', 'WEB 3D'],
    },
    scene5: {
      headline: 'Jede WRO 2026 Etappe an einem Ort.',
      subline: 'CAD-Design · Forschung · Code · Wettbewerb',
      footer: 'Jihoon Bae · K.F.C. Code Chaser — WRO 2026 Portfolio',
      defaultLabels: ['WRO 2026 ROBOT', '3D CAD ARCHIVE', 'FIELD RECORD'],
    },
    scene6: {
      headline: 'Von mir gebaut. Durch Code bewiesen.',
      subline: 'JIHOON BAE  ·  K.F.C. CODE CHASER',
      cta: 'WRO 2026 PORTFOLIO',
    },
  },
  fr: {
    ui: {
      modalTitle: 'Jihoon Bae · Portfolio WRO 2026',
      play: 'Lire',
      pause: 'Pause',
      restart: 'Recommencer',
      mute: 'Muet',
      unmute: 'Son activé',
      modelSelectTitle: 'Choisir le modèle 3D WRO 2026',
      modelLoading: 'Chargement du modèle 3D WRO 2026...',
      modelReady: (n) => `3D réel WRO 2026 (${n} pièces)`,
      modelPreviewFallback: 'Aperçu WRO 2026 affiché',
      heroButton: 'Vidéo',
      closeLabel: 'Fermer',
      enterSite: 'Entrer',
    },
    sceneLabels: ['INTRO', 'INGÉNIERIE', 'MODÈLE 3D', 'DÉTAILS', 'WRO 2026', 'FIN'],
    scene1: {
      line1: 'Conçu par mes soins,',
      line2: 'Mon robot WRO 2026.',
      kicker: 'JIHOON BAE  ·  K.F.C. CODE CHASER  ·  WRO 2026',
    },
    scene2: {
      problems: ['Montrer le seul résultat', 'Des photos figées', 'Un processus invisible'],
      statSubtitle: 'Architecture standard de mon robot WRO 2026',
      statKeys: ['FORMAT', 'CACHE', 'STREAM'],
    },
    scene3: {
      captionBuild: 'Mon châssis WRO 2026 · assemblage étape par étape',
      captionExplode: 'Vue éclatée révélant chaque mécanisme',
      captionColor: 'Rendu ABS SPIKE / Technic authentique',
      captionMono: 'Mode monochrome centré sur la structure',
      captionWire: 'Vérification de précision filaire CAD',
      explodeLabel: (pct) => `ÉCLATÉ ${pct}%`,
      partsSuffix: (n) => `  ·  ${n} PIÈCES`,
      loadingBadge: 'CHARGEMENT 3D WRO 2026...',
      defaultFileLabel: 'WRO_2026_ROBOT.io',
    },
    scene4: {
      slides: [
        {
          title: 'Gestion BOM pièce par pièce',
          desc: 'Chaque référence, quantité et étape documentées par mes soins',
        },
        {
          title: 'Validation multi-angles',
          desc: 'Contrôle des jeux et de l’équilibre en ISO, Face, Dessus et Profil',
        },
        {
          title: 'Conception et code de bout en bout',
          desc: 'De Studio 2.0 CAD à cette archive 3D web développée par moi',
        },
      ],
      slide3Tags: ['WRO 2026', 'STUDIO 2.0', 'WEB 3D'],
    },
    scene5: {
      headline: 'Tout mon parcours WRO 2026 réuni ici.',
      subline: 'CAO · Journal · Code · Compétition',
      footer: 'Jihoon Bae · K.F.C. Code Chaser — Portfolio WRO 2026',
      defaultLabels: ['WRO 2026 ROBOT', '3D CAD ARCHIVE', 'FIELD RECORD'],
    },
    scene6: {
      headline: 'Conçu par moi. Prouvé par le code.',
      subline: 'JIHOON BAE  ·  K.F.C. CODE CHASER',
      cta: 'WRO 2026 PORTFOLIO',
    },
  },
};

export const PROMO_LANG_OPTIONS: Array<{ code: Language; short: string }> = [
  { code: 'ko', short: 'KO' },
  { code: 'en', short: 'EN' },
  { code: 'ja', short: 'JA' },
  { code: 'zh', short: 'ZH' },
  { code: 'es', short: 'ES' },
  { code: 'de', short: 'DE' },
  { code: 'fr', short: 'FR' },
];
