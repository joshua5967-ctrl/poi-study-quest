export interface TextbookEntry {
  id: string
  yearLevel: 'Standard 4' | 'Tingkatan 1'
  subject: string
  curriculum: 'KSSR Semakan' | 'KP2027'
  textbookRef: string
  chapter: string
  pages: string
  lessonIds: string[]
  summary: string
  keyPoints: string[]
  examples: string[]
  glossary?: { term: string; en: string }[]
  keywords: string[]
}

export interface LibraryResponse {
  yearLevel: string
  vaultUrl: string
  vaultLabel: string
  entries: TextbookEntry[]
}

const VAULTS: Record<string, { url: string; label: string }> = {
  'Standard 4': {
    url: 'https://drive.google.com/drive/folders/1cKeLAh0iiny3VOXB86yL3-DwYP01SRqc',
    label: 'John — Standard 4 Textbook Vault (Google Drive)'
  },
  'Tingkatan 1': {
    url: 'https://drive.google.com/drive/folders/1wP5l86cNEGFdwH38_do9P84J4Vs9Qkub',
    label: 'Joseph — Tingkatan 1 Textbook Vault (Google Drive)'
  }
}

const ENTRIES: TextbookEntry[] = [
  // ===== JOHN: STANDARD 4 (KSSR SEMAKAN 2017) =====
  {
    id: 'lib_j_math_01',
    yearLevel: 'Standard 4',
    subject: 'Mathematics',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Mathematics Year 4 (DLP) Textbook — Topic 2: Fractions, Decimals and Percentages',
    chapter: 'Topic 2: Fractions & Equivalent Fractions',
    pages: 'pp. 67–84',
    lessonIds: ['j_math_01'],
    summary: 'Understand proper fractions, improper fractions, mixed numbers, and how to find equivalent fractions or add/subtract fractions with related denominators.',
    keyPoints: [
      'Numerator (top) = shaded/chosen parts; Denominator (bottom) = total equal parts in 1 whole.',
      'Equivalent fractions: multiply or divide BOTH numerator and denominator by the same non-zero number (e.g. 1/8 = 2/16 = 3/24).',
      'To add or subtract fractions with different denominators, first convert them to the SAME denominator.',
      'Improper fraction → Mixed number: divide numerator by denominator (quotient = whole number, remainder = new numerator).'
    ],
    examples: [
      '1/7 + 3/14 = 2/14 + 3/14 = 5/14',
      '7/4 = 1 whole and 3/4 left over → 1 3/4'
    ],
    keywords: ['fraction', 'numerator', 'denominator', 'equivalent', 'mixed number', 'improper', 'add', 'subtract', 'pecahan']
  },
  {
    id: 'lib_j_math_02',
    yearLevel: 'Standard 4',
    subject: 'Mathematics',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Mathematics Year 4 SK (DLP) Unit 2: Fractions, Decimals and Percentages (page not confirmed)',
    chapter: 'Fractions: comparing, improper fractions and mixed numbers',
    pages: 'belum disahkan',
    lessonIds: ['j_math_02'],
    summary: 'How to compare fractions when the bottom numbers are different, and how to change between improper fractions and mixed numbers.',
    keyPoints: [
      'Fractions are easy to compare when the parts are the same size, so change them to the same bottom number first.',
      'When the bottom numbers match, the bigger top number is the bigger fraction.',
      'An improper fraction has a top number that is equal to or bigger than its bottom number.',
      'A mixed number is a whole number together with a proper fraction.'
    ],
    examples: [
      'To compare sixths with halves, change the halves into sixths first.',
      'A ruler shows a mixed number when something is longer than 1 whole unit but does not reach the next one.'
    ],
    glossary: [
      { term: 'numerator', en: 'the top number: how many parts we have' },
      { term: 'denominator', en: 'the bottom number: how many equal parts make one whole' },
      { term: 'proper fraction', en: 'a fraction smaller than one whole' },
      { term: 'improper fraction', en: 'a fraction equal to or bigger than one whole' },
      { term: 'mixed number', en: 'a whole number and a proper fraction together' }
    ],
    keywords: ['mathematics', 'fractions', 'compare', 'denominator', 'improper fraction', 'mixed number']
  },
  {
    id: 'lib_j_math_03',
    yearLevel: 'Standard 4',
    subject: 'Mathematics',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Mathematics Year 4 SK (DLP) Unit 1: Numbers and Operations, first part (contents page only; pages not checked)',
    chapter: 'Unit 1: Whole Numbers up to 100 000',
    pages: 'belum disahkan',
    lessonIds: ['j_math_03'],
    summary: 'How to read, compare and arrange big numbers, spot even and odd numbers, follow number patterns, estimate and round off.',
    keyPoints: [
      'The place of a digit tells you what the digit is worth. A zero keeps an empty place.',
      'To compare numbers, count the digits first. Then compare from the left, one place at a time.',
      'The ones digit tells you if a number is even or odd. A pattern has a rule: its direction and the size of its jump.',
      'To round off, look at the digit just to the right of the place. 5 or more: go up. Less than 5: stay.'
    ],
    examples: [
      '83 021 is read as eighty-three thousand and twenty-one.',
      '82 563 rounded off to the nearest hundred is 82 600.'
    ],
    glossary: [
      { term: 'digit', en: 'any of the signs 0 to 9 that we use to write numbers' },
      { term: 'place value', en: 'what a place is worth, such as tens or thousands' },
      { term: 'ascending order', en: 'from the smallest to the greatest' },
      { term: 'descending order', en: 'from the greatest to the smallest' },
      { term: 'estimate', en: 'a sensible guess that uses something you know' },
      { term: 'round off', en: 'to change a number to a close, easier number' }
    ],
    keywords: ['mathematics', 'whole numbers', 'place value', 'compare', 'even and odd', 'number patterns', 'estimate', 'round off']
  },
  {
    id: 'lib_j_sci_01',
    yearLevel: 'Standard 4',
    subject: 'Science',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Science Year 4 (DLP) Textbook — Unit 1: Scientific Skills',
    chapter: 'Unit 1: Science Process Skills & Fair Tests',
    pages: 'pp. 1–16',
    lessonIds: ['j_sci_01'],
    summary: 'Core Science Process Skills: observing, classifying, measuring with numbers, inferring, predicting, communicating, and controlling variables in a fair test.',
    keyPoints: [
      'Observation: what you directly see, hear, touch, smell, or measure (facts only).',
      'Inference: a logical explanation/reason WHY an observation happened.',
      'Fair Test Variables: Manipulated (changed by you), Responding (measured result), Constant (kept the same).',
      'Always change ONLY ONE manipulated variable at a time so the test stays fair.'
    ],
    examples: [
      'Observation: The torch light is dim. Inference: The batteries are weak.',
      'Testing sunlight on plant growth → Manipulated: amount of sunlight; Constant: type of plant, pot size, amount of water; Responding: height of plant.'
    ],
    keywords: ['science', 'observation', 'inference', 'variable', 'manipulated', 'responding', 'constant', 'fair test', 'predict', 'classify']
  },
  {
    id: 'lib_j_sci_02',
    yearLevel: 'Standard 4',
    subject: 'Science',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Science Year 4 SK (DLP) Unit 2: Humans (order not confirmed for 2027)',
    chapter: 'Unit 2: Humans',
    pages: 'belum disahkan',
    lessonIds: ['j_sci_02'],
    summary: 'How air moves in and out of the body, how the body gets rid of its wastes, and how we notice changes around us and react to stay safe.',
    keyPoints: [
      'To inhale is to breathe in; to exhale is to breathe out.',
      'The harder the body works, the higher the rate of breathing.',
      'Excretion removes wastes that the body has made. Defecation removes food that could not be digested.',
      'A stimulus is a change that we notice. A response is what we do about it.'
    ],
    examples: [
      'Smelling a jasmine flower means breathing in; blowing out a candle means breathing out.',
      'An ant bites your leg (stimulus) and you brush it away (response).'
    ],
    glossary: [
      { term: 'inhale', en: 'to breathe in' },
      { term: 'exhale', en: 'to breathe out' },
      { term: 'excretion', en: 'removing wastes made by the body' },
      { term: 'stimulus', en: 'a change that the body notices' },
      { term: 'response', en: 'what the body does about a change' }
    ],
    keywords: ['science', 'humans', 'breathing', 'inhale', 'exhale', 'excretion', 'defecation', 'stimulus', 'response']
  },
  {
    id: 'lib_j_sci_03',
    yearLevel: 'Standard 4',
    subject: 'Science',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Science Year 4 SK (DLP) Unit 1: Scientific Skills, second part (contents page only; pages not checked)',
    chapter: 'Unit 1: Fair Tests and More Science Skills',
    pages: 'belum disahkan',
    lessonIds: ['j_sci_03'],
    summary: 'How to describe changes over time, say what results show, define a word by a test, and plan a fair test with a hypothesis.',
    keyPoints: [
      'Space-time relationship: how a position, shape or size changes as time passes.',
      'To interpret data is to say what the numbers show, with no reason and no guess about the future.',
      'To define operationally is to say what you do and what you observe.',
      'In a fair test, change one variable, measure another, and keep the rest the same.'
    ],
    examples: [
      'Kites at the beach: Saturday 6, Sunday 13. The numbers show more kites on Sunday. “It was windier” would be an inference.',
      'Yeast test → change the amount of yeast, measure the height of the dough, keep the flour and water the same.'
    ],
    glossary: [
      { term: 'data', en: 'facts and numbers collected in a test' },
      { term: 'variable', en: 'something that can change in a test' },
      { term: 'manipulated variable', en: 'what you change on purpose' },
      { term: 'responding variable', en: 'what you measure or observe' },
      { term: 'constant variable', en: 'what you keep the same' },
      { term: 'hypothesis', en: 'a statement you can test; it links what you change to what you measure' }
    ],
    keywords: ['science', 'fair test', 'variable', 'hypothesis', 'data', 'table', 'experiment', 'space-time']
  },
  {
    id: 'lib_j_zh_01',
    yearLevel: 'Standard 4',
    subject: 'Chinese',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Bahasa Cina Sekolah Kebangsaan (BC SK) Tahun 4 — Unit 1',
    chapter: 'Unit 1: Campus & Daily Classroom Vocabulary',
    pages: 'Unit 1 · pp. 1–10',
    lessonIds: ['j_zh_01'],
    summary: 'Key school places, daily classroom actions, polite expressions, and stroke-order habits for BC SK Level 2.',
    keyPoints: [
      'School places & items: 学校 (xué xiào = school), 课室 / 教室 (kè shì / jiào shì = classroom), 图书馆 (tú shū guǎn = library), 食堂 (shí táng = canteen), 书包 (shū bāo = schoolbag).',
      'People at school: 老师 (lǎo shī = teacher), 朋友 (péng you = friend).',
      'Basic sentence pattern: Subject + 在 (zài, at) + Place + Action (e.g. 我在海边玩 = I play at the beach).',
      'Stroke order rules: top to bottom, left to right, horizontal before vertical, outside before inside, close the box last.'
    ],
    examples: [
      '我在课室上课。(Wǒ zài kè shì shàng kè. — I have class in the classroom.)',
      '同学们在食堂吃午饭。(Tóng xué men zài shí táng chī wǔ fàn. — Classmates eat lunch at the canteen.)'
    ],
    glossary: [
      { term: '学校 (xué xiào)', en: 'school' },
      { term: '课室 (kè shì)', en: 'classroom' },
      { term: '图书馆 (tú shū guǎn)', en: 'library' },
      { term: '食堂 (shí táng)', en: 'canteen' },
      { term: '书包 (shū bāo)', en: 'schoolbag' },
      { term: '老师 (lǎo shī)', en: 'teacher' },
      { term: '朋友 (péng you)', en: 'friend' }
    ],
    keywords: ['chinese', 'bc', 'pinyin', 'school', 'library', 'canteen', 'classroom', 'stroke', '学校', '教室', '图书馆', '食堂']
  },
  {
    id: 'lib_j_zh_02',
    yearLevel: 'Standard 4',
    subject: 'Chinese',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Bahasa Cina Tahun 4 SK Unit 2: 我住的地方 (unit belum disahkan)',
    chapter: 'Unit 2: Where I Live',
    pages: 'belum disahkan',
    lessonIds: ['j_zh_02'],
    summary: 'Names of places near home, what people do there, how to say where something is, and how to say the way people travel.',
    keyPoints: [
      'Think first of what people do at a place, then read the whole name to the last character.',
      'Where something is: the thing + 在 + the other thing + the position word.',
      'How someone travels: person + transport + 去 + the place.',
      '附近有… means there is one nearby; 附近没有… means there is none.'
    ],
    examples: [
      '猫在床下面。(The cat is under the bed.)',
      '球在盒子里面。(Qiú zài hézi lǐmian. — The ball is inside the box.)'
    ],
    glossary: [
      { term: '附近 (fù jìn)', en: 'nearby' },
      { term: '面包店 (miàn bāo diàn)', en: 'bakery' },
      { term: '电影院 (diàn yǐng yuàn)', en: 'cinema' },
      { term: '下面 (xià mian)', en: 'under' },
      { term: '里面 (lǐ mian)', en: 'inside' }
    ],
    keywords: ['chinese', 'bahasa cina', 'places', 'position', 'transport', 'nearby', 'directions']
  },
  {
    id: 'lib_j_eng_01',
    yearLevel: 'Standard 4',
    subject: 'English',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Get Smart Plus 4 Student Book — Unit 1: Where Are You From?',
    chapter: 'Unit 1: Countries, Nationalities & Adverbs of Frequency',
    pages: 'pp. 5–14',
    lessonIds: ['j_eng_01'],
    summary: 'Talk about where people are from, match countries to nationalities, describe daily habits with adverbs of frequency, and contrast Present Simple vs Present Continuous.',
    keyPoints: [
      'Country → Nationality: Malaysia → Malaysian, Japan → Japanese, Brazil → Brazilian, Korea → Korean, UK → British, US → American, Mexico → Mexican.',
      'Adverbs of frequency: always (100%) → usually → sometimes → never (0%). Place them BEFORE the main action verb (e.g. "We usually feed our fish at noon").',
      'Present Simple (habits): add -s/-es for he/she/it (e.g. "She swims on Mondays").',
      'Present Continuous (happening right now): am/is/are + verb-ing (e.g. "Look! They are painting a wall").'
    ],
    examples: [
      'Where are you from? → I am from Malaysia. I am Malaysian.',
      'The shop near my house always closes at ten.'
    ],
    keywords: ['english', 'get smart', 'country', 'nationality', 'always', 'usually', 'sometimes', 'never', 'present simple', 'present continuous']
  },
  {
    id: 'lib_j_eng_02',
    yearLevel: 'Standard 4',
    subject: 'English',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Get Smart Plus 4 Student\'s Book Unit 2: My Week (not confirmed)',
    chapter: 'Unit 2: My Week',
    pages: 'belum disahkan',
    lessonIds: ['j_eng_02'],
    summary: 'Talk about your week: say the day and the time, ask and answer questions about habits, and talk about jobs you must do.',
    keyPoints: [
      'Check if you are naming a day, a clock time or a part of the day. Each one has its own small word.',
      '"Past" is for minutes after the hour. "To" is for minutes before the next hour.',
      'Questions about habits begin with a helper, and the main verb stays plain.',
      'To talk about a duty, use a form of "have" with "to".'
    ],
    examples: [
      'Farid swims on Thursday.',
      'The bus comes at a quarter to two.'
    ],
    glossary: [
      { term: 'timetable', en: 'a list of times when things happen' },
      { term: 'duty', en: 'a job that you must do' },
      { term: 'habit', en: 'something you do again and again' },
      { term: 'quarter of an hour', en: '15 minutes' },
      { term: 'half an hour', en: '30 minutes' }
    ],
    keywords: ['english', 'my week', 'days', 'time', 'questions', 'habits', 'duties', 'present simple']
  },
  {
    id: 'lib_j_eng_03',
    yearLevel: 'Standard 4',
    subject: 'English',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Get Smart Plus 4 Student\'s Book Module 2: My week (contents page only; pages not checked)',
    chapter: 'Module 2: School Subjects and How Often',
    pages: 'belum disahkan',
    lessonIds: ['j_eng_03'],
    summary: 'Talk about school subjects and say why you like them, read a small timetable, and ask and say how often things happen.',
    keyPoints: [
      'Name the subject first. Then give a reason with "because".',
      'In a timetable, find the day and read only that line.',
      '"How often" asks how many times. Count the days before you answer.',
      'The counting words normally go at the end of the sentence.'
    ],
    examples: [
      'My favourite subject is BM because I like reading stories.',
      'The twins read comics every day.'
    ],
    glossary: [
      { term: 'subject', en: 'something you learn about at school' },
      { term: 'timetable', en: 'a list that shows the lessons on each day' },
      { term: 'favourite', en: 'the one you like most' },
      { term: 'once', en: '1 time' },
      { term: 'twice', en: '2 times' },
      { term: 'housework', en: 'jobs at home, such as mopping the floor' }
    ],
    keywords: ['english', 'my week', 'school subjects', 'timetable', 'favourite', 'how often', 'housework']
  },
  {
    id: 'lib_j_sej_01',
    yearLevel: 'Standard 4',
    subject: 'Sejarah',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Buku Teks Sejarah Tahun 4 — Unit 1: Mengenali Sejarah',
    chapter: 'Unit 1: Pengertian Sejarah, Sumber & Garis Masa',
    pages: 'pp. 2–15',
    lessonIds: ['j_sej_01'],
    summary: 'Fahami maksud sejarah, bezakan sumber primer dan sumber sekunder, kenal pasti tiga kaedah penyelidikan sejarah, unit masa, kronologi, serta sebab dan akibat.',
    keyPoints: [
      'Sejarah ialah kisah sebenar dari zaman dahulu, bukan cerita rekaan. Kita mengetahuinya melalui bahan bukti.',
      'Sumber Primer (asli, belum diolah): fosil, artifak, batu bersurat, manuskrip, diari asal.',
      'Sumber Sekunder (sudah diolah/ditulis semula): buku teks, majalah, ensiklopedia, akhbar.',
      '3 Kaedah Penyelidikan: Lisan (temu bual), Bertulis (baca rekod/batu bersurat), Arkeologi (gali tapak purba).',
      'Unit Masa: 1 dekad = 10 tahun | 1 abad = 100 tahun | 1 alaf = 1000 tahun. Kronologi = urutan masa.'
    ],
    examples: [
      'Merakam cerita seorang nelayan tua tentang pantai dahulu → Kaedah Lisan.',
      'Susunan kronologi betul: 1786 → 1874 → 1896.'
    ],
    glossary: [
      { term: 'sumber primer', en: 'primary source (original)' },
      { term: 'sumber sekunder', en: 'secondary source (rewritten/published)' },
      { term: 'kronologi', en: 'chronology (time order)' },
      { term: 'sebab & akibat', en: 'cause & effect' }
    ],
    keywords: ['sejarah', 'sumber primer', 'sumber sekunder', 'arkeologi', 'lisan', 'bertulis', 'dekad', 'abad', 'alaf', 'kronologi', 'sebab', 'akibat']
  },
  {
    id: 'lib_j_sej_02',
    yearLevel: 'Standard 4',
    subject: 'Sejarah',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Buku Teks Sejarah Tahun 4 Unit 2: Saya dan Keluarga (halaman kandungan sahaja; isi belum disemak)',
    chapter: 'Unit 2: Saya dan Keluarga',
    pages: 'belum disahkan',
    lessonIds: ['j_sej_02'],
    summary: 'Belajar mengisi biodata diri dan menggunakan rekod untuk menulis kisah hidup seseorang mengikut urutan. Belajar juga membaca hubungan dan generasi dalam salasilah, serta memahami peranan ahli keluarga.',
    keyPoints: [
      'Tentukan soalan dahulu, kemudian cari rekod yang menyimpan maklumat itu. Semak nama dan tarikhnya.',
      'Biodata diri ialah catatan ringkas tentang seseorang: nama penuh, tarikh lahir, tempat lahir dan jantina. Semak setiap maklumat dengan rekod rasmi.',
      'Cari kata "sebelum" dan "selepas" untuk menyusun peristiwa.',
      'Keluarga asas ialah ibu bapa bersama anak-anak. Keluarga kembangan ada saudara lain yang tinggal bersama. Banyak lagi susunan keluarga yang lain.',
      'Dalam salasilah, garisan ke bawah menunjukkan anak. Orang yang segenerasi berada pada baris yang sama.',
      'Peranan ialah tugas seseorang dalam keluarga. Bapa, ibu dan anak boleh berkongsi tugas, dan setiap keluarga membahagikannya dengan cara sendiri.'
    ],
    examples: [
      'Resit pertama kelas piano bertarikh bulan Mac, jadi Siva mula belajar piano pada bulan Mac.',
      'Puan Lim ialah kakak bapa Mei Ling, jadi Mei Ling ialah anak saudara Puan Lim.'
    ],
    glossary: [
      { term: 'biodata diri', en: 'personal profile' },
      { term: 'peranan', en: 'role; duty' },
      { term: 'rekod', en: 'record' },
      { term: 'bukti', en: 'evidence' },
      { term: 'salasilah', en: 'family tree' },
      { term: 'generasi', en: 'generation' },
      { term: 'keluarga asas', en: 'nuclear family' },
      { term: 'keluarga kembangan', en: 'extended family' }
    ],
    keywords: ['sejarah', 'biodata', 'peranan', 'keluarga', 'rekod', 'bukti', 'salasilah', 'generasi', 'keluarga asas', 'keluarga kembangan']
  },
  {
    id: 'lib_j_bm_01',
    yearLevel: 'Standard 4',
    subject: 'Bahasa Melayu',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Buku Teks Bahasa Melayu Tahun 4 (KSSR Semakan) — unit belum disahkan',
    chapter: 'Tatabahasa: Kata Nama Am, Kata Nama Khas dan Penjodoh Bilangan',
    pages: 'belum disahkan',
    lessonIds: ['j_bm_01'],
    summary: 'Bezakan kata nama am (nama umum, huruf kecil) dengan kata nama khas (nama khusus, huruf besar), dan pilih penjodoh bilangan mengikut jenis serta bentuk kata nama.',
    keyPoints: [
      'Kata nama am ialah nama umum untuk banyak benda, orang atau tempat; ditulis dengan huruf kecil di tengah ayat.',
      'Kata nama khas ialah nama khusus bagi satu orang, tempat, hari, bulan atau haiwan peliharaan; mesti bermula dengan huruf besar.',
      'Penjodoh bilangan dipilih ikut jenis: manusia, haiwan atau benda.',
      'Bagi benda, lihat bentuk dan saiznya: panjang, nipis, besar atau bulat. Ada benda yang mempunyai penjodoh khasnya sendiri.'
    ],
    examples: [
      'gunung (kata nama am) → Gunung Ledang (kata nama khas)',
      'jururawat → manusia · itik → haiwan · pembaris → benda panjang · tuala → benda nipis'
    ],
    glossary: [
      { term: 'kata nama am', en: 'common noun' },
      { term: 'kata nama khas', en: 'proper noun' },
      { term: 'penjodoh bilangan', en: 'classifier / counting word' },
      { term: 'huruf besar', en: 'capital letter' }
    ],
    keywords: ['bahasa melayu', 'tatabahasa', 'kata nama', 'kata nama am', 'kata nama khas', 'huruf besar', 'penjodoh bilangan']
  },
  {
    id: 'lib_j_bm_02',
    yearLevel: 'Standard 4',
    subject: 'Bahasa Melayu',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Buku Teks Bahasa Melayu Tahun 4 (KSSR Semakan) — unit belum disahkan',
    chapter: 'Tatabahasa: Kata Ganti Nama dan Kata Kerja',
    pages: 'belum disahkan',
    lessonIds: ['j_bm_02'],
    summary: 'Pilih kata yang menggantikan nama mengikut orangnya, dan bina kata kerja aktif dengan imbuhan yang sesuai. Kenal pasti juga kata kerja yang memerlukan objek.',
    keyPoints: [
      'Tanya diri kamu: siapa yang bercakap, siapa yang mendengar, dan siapa yang diceritakan?',
      'Ada kata khas untuk orang yang dihormati kerana umur atau jawatannya.',
      'Imbuhan meN- berubah bentuk mengikut huruf pertama kata dasar.',
      'Kata kerja transitif memerlukan objek; kata kerja tak transitif sudah lengkap tanpa objek.'
    ],
    examples: [
      'Kata dasar "baca" menjadi "membaca"; kata dasar "tendang" menjadi "menendang".',
      '"Raju menendang bola." Objeknya ialah bola.'
    ],
    glossary: [
      { term: 'kata ganti nama', en: 'pronoun' },
      { term: 'kata kerja', en: 'verb' },
      { term: 'kata dasar', en: 'root word' },
      { term: 'imbuhan', en: 'affix' },
      { term: 'objek', en: 'object' }
    ],
    keywords: ['bahasa melayu', 'tatabahasa', 'kata ganti nama', 'kata kerja', 'imbuhan', 'transitif', 'tak transitif']
  },
  {
    id: 'lib_j_rbt_01',
    yearLevel: 'Standard 4',
    subject: 'RBT',
    curriculum: 'KSSR Semakan',
    textbookRef: 'RBT Tahun 4 — Unit 1 & 2: Keselamatan Bengkel & Pengenalan Reka Bentuk',
    chapter: 'Unit 1 & 2: Workshop Safety & Simple Design Process',
    pages: 'pp. 1–28',
    lessonIds: ['j_rbt_01'],
    summary: 'Follow RBT workshop safety rules, identify protective gear, and follow the step-by-step design process from sketching to building and testing a prototype.',
    keyPoints: [
      'Workshop rules: wait for teacher permission before entering, wear covered shoes + apron, tie back long hair, keep windows/doors open, never touch switches with wet hands.',
      'Report broken or loose tools immediately; clean workbench and return tools to labelled racks after class.',
      'Design sequence: Identify problem → Sketch idea & measure → Choose safe materials → Build prototype → Test & improve.',
      'Structural strength tip: wider bases and triangular supports prevent tipping; folded pleats stiffen cardboard.'
    ],
    examples: [
      'Ribbon (RM1) + foam board (RM7) = RM8 total material cost.',
      'Kite string snaps in the wind → change to a thicker string, then test the kite again.'
    ],
    keywords: ['rbt', 'workshop', 'safety', 'apron', 'first aid', 'design', 'sketch', 'prototype', 'cardboard', 'budget']
  },
  {
    id: 'lib_j_rbt_02',
    yearLevel: 'Standard 4',
    subject: 'RBT',
    curriculum: 'KSSR Semakan',
    textbookRef: 'RBT Tahun 4 Unit 2: Pengenalan Reka Bentuk – bentuk asas dan gabungan (not confirmed for 2027)',
    chapter: 'Unit 2: Basic Shapes, Solid Forms and Combining Them',
    pages: 'belum disahkan',
    lessonIds: ['j_rbt_02'],
    summary: 'Tell flat shapes from solid forms, find them in everyday objects, and join simple forms into a product in which every part does its job.',
    keyPoints: [
      'A flat shape (2D) has length and width. A solid form (3D) has height too.',
      'Describe a flat shape by its sides and corners. Describe a solid form by its flat faces, curved surfaces and corners.',
      'To understand a product, look at one part at a time and name the form of that part.',
      'Ask what job a part does. Then look at its surfaces: can they do that job?'
    ],
    examples: [
      'A round cake is like a cylinder, and its bottom is a circle.',
      'A model water tank: a hollow cylinder holds the water, and thin legs keep it up.'
    ],
    glossary: [
      { term: 'flat shape (2D)', en: 'a shape with length and width only' },
      { term: 'solid form (3D)', en: 'a form with length, width and height' },
      { term: 'face', en: 'a flat part on the outside of a solid form' },
      { term: 'curved surface', en: 'an outside part that bends round' },
      { term: 'hollow', en: 'with empty space inside' },
      { term: 'combine', en: 'to join parts together' }
    ],
    keywords: ['rbt', 'flat shape', 'solid form', 'face', 'curved surface', 'corner', 'combine', 'hollow']
  },
  {
    id: 'lib_j_moral_01',
    yearLevel: 'Standard 4',
    subject: 'Pendidikan Moral',
    curriculum: 'KSSR Semakan',
    textbookRef: 'Pendidikan Moral Tahun 4: Saya dan Jiran – baik hati dan bertanggungjawab (unit belum disahkan)',
    chapter: 'Saya dan Jiran',
    pages: 'belum disahkan',
    lessonIds: ['j_moral_01'],
    summary: 'Belajar mengambil berat akan jiran dengan cara yang selamat dan sesuai. Belajar juga menepati janji, menjaga barang orang dan menghormati tempat yang dikongsi.',
    keyPoints: [
      'Lihat, fikir, buat: perhatikan keadaan jiran, fikirkan keperluannya, kemudian bertindak.',
      'Bantuan mesti selamat. Kerja yang berbahaya ialah kerja orang dewasa.',
      'Fikir sebelum berjanji. Selepas berjanji, tunaikan janji itu walaupun tiada orang melihat.',
      'Jika tersilap, bercakap benar dan betulkan keadaan. Jangan menuding jari kepada orang lain.'
    ],
    examples: [
      'Jiran mendukung bayi, jadi Aisyah membuka pintu pagar untuknya.',
      'Aisyah mengelap cat pada meja batu di taman sebelum balik.'
    ],
    glossary: [
      { term: 'jiran', en: 'neighbour' },
      { term: 'keperluan', en: 'need' },
      { term: 'janji', en: 'promise' },
      { term: 'berterus terang', en: 'to be honest; to tell the truth' },
      { term: 'dikongsi', en: 'shared' },
      { term: 'mengambil berat', en: 'to care about' }
    ],
    keywords: ['pendidikan moral', 'jiran', 'nilai murni', 'janji', 'keperluan', 'keselamatan', 'tempat dikongsi']
  },
  {
    id: 'lib_j_pjpk_01',
    yearLevel: 'Standard 4',
    subject: 'PJPK',
    curriculum: 'KSSR Semakan',
    textbookRef: 'PJPK Tahun 4: Kecergasan, keselamatan dan pemakanan sihat (unit belum disahkan)',
    chapter: 'Bersenam dengan Selamat dan Makanan Seimbang',
    pages: 'belum disahkan',
    lessonIds: ['j_pjpk_01'],
    summary: 'Cara menyediakan badan untuk bersenam, menjaga keselamatan semasa bermain, dan memilih makanan yang pelbagai serta bersih.',
    keyPoints: [
      'Memanaskan badan menyediakan badan untuk bergerak. Menyejukkan badan membantu badan tenang semula.',
      'Semak tiga perkara sebelum bermain: pakaian, tempat dan minuman.',
      'Setiap kumpulan makanan ada tugas utama, jadi badan memerlukan makanan yang pelbagai.',
      'Panduan "suku-suku separuh" membantu kita membahagikan ruang pada pinggan.'
    ],
    examples: [
      'Farid mengangkat lutut sebelum bermain sepak takraw.',
      'Pinggan Lina: kailan dan tembikai di sebelah kiri; nasi dan tauhu di sebelah kanan.'
    ],
    glossary: [
      { term: 'memanaskan badan', en: 'to warm up' },
      { term: 'menyejukkan badan', en: 'to cool down' },
      { term: 'tenaga', en: 'energy' },
      { term: 'tumbesaran', en: 'growth' },
      { term: 'seimbang', en: 'balanced' },
      { term: 'suku-suku separuh', en: 'quarter, quarter, half (a plate guide)' }
    ],
    keywords: ['pjpk', 'senaman', 'keselamatan', 'memanaskan badan', 'menyejukkan badan', 'makanan seimbang', 'suku-suku separuh', 'kebersihan']
  },

  // ===== JOSEPH: TINGKATAN 1 (KP2027) =====
  {
    id: 'lib_s_math_01',
    yearLevel: 'Tingkatan 1',
    subject: 'Mathematics',
    curriculum: 'KP2027',
    textbookRef: 'Mathematics Form 1 (DLP · KP2027) — Linear Equations & Rational Numbers',
    chapter: 'Chapter 1 & 6: Directed Numbers & Linear Equations',
    pages: 'Core Reference',
    lessonIds: ['s_math_01'],
    summary: 'Solve one-variable linear equations using inverse operations (balancing both sides) and apply signed-number rules accurately.',
    keyPoints: [
      'Balance rule: whatever operation you do to the left side of "=", do the exact same to the right side.',
      'Undo addition/subtraction first, then undo multiplication/division to isolate the unknown variable x.',
      'Signed-number multiplication/division: same signs → positive (+); different signs → negative (−).',
      'Always substitute your final value of x back into the original equation to verify.'
    ],
    examples: [
      '3x + 5 = 20 → 3x = 15 → x = 5 (Check: 3(5) + 5 = 20 ✓)',
      '2(x − 4) = 10 → x − 4 = 5 → x = 9'
    ],
    keywords: ['math', 'algebra', 'linear equation', 'variable', 'balance', 'inverse', 'negative', 'rational', 'solve']
  },
  {
    id: 'lib_s_math_02',
    yearLevel: 'Tingkatan 1',
    subject: 'Mathematics',
    curriculum: 'KP2027',
    textbookRef: 'Mathematics Form 1 (DLP KP2027) Chapter 2: Factors and Multiples (order not confirmed)',
    chapter: 'Chapter 2: Factors and Multiples',
    pages: 'belum disahkan',
    lessonIds: ['s_math_02'],
    summary: 'Factors, prime numbers and prime factorisation, multiples, and how to choose between the HCF and the LCM in everyday problems.',
    keyPoints: [
      'A factor divides a number exactly. Both 1 and the number itself count as factors.',
      'A prime number has exactly two different factors, so 1 is not prime.',
      'The HCF is the largest factor that two numbers share. The LCM is the smallest multiple that they share.',
      'Splitting into equal sets points to the HCF. Waiting for repeating things to match points to the LCM.'
    ],
    examples: [
      '164 = 2 × 2 × 41 is a prime factorisation, because every number in it is prime.',
      'Packing two kinds of snacks into identical bags is an HCF problem.'
    ],
    glossary: [
      { term: 'factor', en: 'a number that divides another number exactly' },
      { term: 'multiple', en: 'a number in the times table of another number' },
      { term: 'prime number', en: 'a number with exactly two different factors' },
      { term: 'HCF', en: 'highest common factor' },
      { term: 'LCM', en: 'lowest common multiple' }
    ],
    keywords: ['mathematics', 'factors', 'multiples', 'prime', 'prime factorisation', 'hcf', 'lcm']
  },
  {
    id: 'lib_s_sci_01',
    yearLevel: 'Tingkatan 1',
    subject: 'Science',
    curriculum: 'KP2027',
    textbookRef: 'Science Form 1 (DLP · KP2027) — Chapter 1: Scientific Investigation & SI Units',
    chapter: 'Chapter 1: Variables, Hypotheses, Fair Tests & SI Units',
    pages: 'Core Reference',
    lessonIds: ['s_sci_01'],
    summary: 'Design fair scientific investigations by controlling variables, writing testable hypotheses, using a control setup, repeating trials for reliability, and converting SI units.',
    keyPoints: [
      'Manipulated Variable = the ONE factor you deliberately change. Responding Variable = the outcome you measure. Constant Variables = every factor kept identical for a fair test.',
      'Testable Hypothesis: links the manipulated variable to the responding variable (e.g. "The longer the exercise, the faster the heartbeat").',
      'Control Setup: an unchanged comparison group (e.g. a cup without a lid) kept under identical conditions to prove the tested factor caused the difference.',
      'Repeating trials (e.g. 3× stopwatch readings) and taking the average reduces random human reaction-time errors.',
      'SI Units: Mass = kilogram (kg), Length = metre (m), Time = second (s), Temperature = Kelvin (K). Prefix kilo- = 1000 (1 kg = 1000 g; 4.7 kg = 4700 g).'
    ],
    examples: [
      'Paper plane test: Manipulated = wing size; Responding = distance flown; Constant = type of paper & launch angle.',
      '4.7 kg × 1000 = 4700 g.'
    ],
    keywords: ['science', 'variables', 'manipulated', 'responding', 'constant', 'hypothesis', 'control', 'fair test', 'si units', 'kilogram', 'grams']
  },
  {
    id: 'lib_s_sci_02',
    yearLevel: 'Tingkatan 1',
    subject: 'Science',
    curriculum: 'KP2027',
    textbookRef: 'Science Form 1 (DLP KP2027) Chapter 2: Cells and Organisation of Organisms (order not confirmed)',
    chapter: 'Chapter 2: Cells and the Organisation of Organisms',
    pages: 'belum disahkan',
    lessonIds: ['s_sci_02'],
    summary: 'The parts of a cell and their jobs, how plant and animal cells differ, how to use a microscope, and how cells are organised to build a whole living thing.',
    keyPoints: [
      'The cell is the basic unit of life, and each cell part has its own job.',
      'Total magnification = eyepiece power × objective power.',
      'Unicellular organisms have one cell; multicellular organisms have many cells that share the work.',
      'Going up the levels, each level is built from the one below it, from a single cell to the whole organism.'
    ],
    examples: [
      'A ×10 eyepiece with a ×4 objective makes the specimen look 40 times bigger.',
      'Euglena is one complete living cell; a mango tree has very many cells.'
    ],
    glossary: [
      { term: 'unicellular', en: 'made of one cell' },
      { term: 'multicellular', en: 'made of many cells' },
      { term: 'specimen', en: 'the thing you look at under a microscope' },
      { term: 'magnification', en: 'how many times bigger something looks' },
      { term: 'organism', en: 'a complete living thing' }
    ],
    keywords: ['science', 'cell', 'microscope', 'magnification', 'unicellular', 'multicellular', 'organism', 'levels of organisation']
  },
  {
    id: 'lib_s_bm_01',
    yearLevel: 'Tingkatan 1',
    subject: 'Bahasa Melayu',
    curriculum: 'KP2027',
    textbookRef: 'Bahasa Melayu Tingkatan 1 (KP2027) & Antologi KOMSAS Kuingin Berterima Kasih',
    chapter: 'Tatabahasa: Kata Sendi Nama & Nilai Murni KOMSAS',
    pages: 'Core Reference',
    lessonIds: ['s_bm_01'],
    summary: 'Gunakan kata sendi nama dengan tepat mengikut konteks (tempat, masa, arah, orang/asal) dan kenal pasti nilai murni serta pengajaran dalam karya KOMSAS.',
    keyPoints: [
      'di → tempat sahaja (di sekolah, di Johor). JANGAN guna "di" untuk masa!',
      'pada → masa, benda abstrak, atau manusia/haiwan (pada bulan Mac, pada tahun 2027).',
      'dari → arah, tempat, atau masa (dari selatan, dari rumah, dari petang).',
      'daripada → punca/orang, asal kejadian bahan, atau perbandingan (daripada abang, daripada getah, lebih laju daripada).',
      'Ringkasan Sajak "Kuingin Berterima Kasih" (Ihsan Noorzali): Penyajak ingin berterima kasih kepada hujan yang menyuburkan tanaman, tanah yang memberi rezeki, ikan di laut, dan pejuang negara yang sanggup berkorban demi keamanan tanah air.',
      'Nilai KOMSAS: kesyukuran, menghargai jasa, kasih sayang, ketabahan, hormat-menghormati.'
    ],
    examples: [
      'Kami bercuti PADA bulan Mac DI Pulau Tioman.',
      'Pesanan itu datang DARIPADA abang; tayar dibuat DARIPADA getah.'
    ],
    glossary: [
      { term: 'kata sendi nama', en: 'preposition' },
      { term: 'nilai murni', en: 'moral value' },
      { term: 'pengajaran', en: 'lesson / takeaway' }
    ],
    keywords: ['bm', 'bahasa melayu', 'kata sendi nama', 'di', 'pada', 'dari', 'daripada', 'komsas', 'nilai murni']
  },
  {
    id: 'lib_s_bm_02',
    yearLevel: 'Tingkatan 1',
    subject: 'Bahasa Melayu',
    curriculum: 'KP2027',
    textbookRef: 'Bahasa Melayu Tingkatan 1 (KP2027): Tatabahasa – kata hubung dan kata adjektif (unit belum disahkan)',
    chapter: 'Tatabahasa: Kata Hubung dan Kata Adjektif',
    pages: 'belum disahkan',
    lessonIds: ['s_bm_02'],
    summary: 'Memilih kata hubung mengikut maksud ayat, mengenal jenis kata adjektif, dan membandingkan benda dengan penanda darjah yang tepat.',
    keyPoints: [
      'Kata hubung dipilih mengikut maksud: tambahan, pilihan, berlawanan, sebab, tujuan, syarat, masa, percanggahan.',
      'Satu percanggahan memerlukan satu kata hubung sahaja.',
      'Kata adjektif menerangkan kata nama. Uji dengan "sangat" di hadapannya.',
      'Satu kata adjektif memerlukan satu penanda darjah sahaja.'
    ],
    examples: [
      'Doktor itu tersenyum dan melambai. (tambahan)',
      'Kerusi merah itu lebih rendah daripada kerusi putih. (dua benda dibandingkan)'
    ],
    glossary: [
      { term: 'kata hubung', en: 'conjunction (joining word)' },
      { term: 'kata adjektif', en: 'adjective (describing word)' },
      { term: 'penanda darjah', en: 'degree word, such as "very"' },
      { term: 'syarat', en: 'condition' },
      { term: 'tujuan', en: 'purpose' },
      { term: 'percanggahan', en: 'contrast' }
    ],
    keywords: ['bahasa melayu', 'tatabahasa', 'kata hubung', 'kata adjektif', 'penanda darjah', 'perbandingan']
  },
  {
    id: 'lib_s_geo_01',
    yearLevel: 'Tingkatan 1',
    subject: 'Geografi',
    curriculum: 'KP2027',
    textbookRef: 'Geografi Tingkatan 1 — Bab 1 & 2: Arah dan Kedudukan',
    chapter: 'Bab 1 & 2: Arah Mata Angin, Bearing Sudutan & Koordinat',
    pages: 'Bab 1–2',
    lessonIds: ['s_geo_01'],
    summary: 'Tentukan 8 arah mata angin, ukur bearing sudutan mengikut pusingan jam dari Utara, dan bezakan kedudukan relatif dengan kedudukan mutlak (latitud & longitud).',
    keyPoints: [
      '4 Arah Utama: Utara (0°/360°), Timur (90°), Selatan (180°), Barat (270°).',
      '4 Arah Perantaraan: Timur Laut (45°), Tenggara (135°), Barat Daya (225°), Barat Laut (315°).',
      'Kompas magnetik mesti diletakkan rata dan dijauhkan daripada objek besi supaya jarum tidak terpesong.',
      'Kedudukan Relatif = merujuk titik rujukan (kiri/kanan/hadapan). Kedudukan Mutlak = Latitud (U/S) dahulu, diikuti Longitud (T/B).',
      'Garisan Khatulistiwa = Latitud 0°; Garisan Meridian Pangkal (GMP) = Longitud 0°; Garisan Tarikh Antarabangsa (GTA) = 180°.'
    ],
    examples: [
      'Bearing Tenggara = titik tengah antara Timur (90°) dan Selatan (180°) = 135°.',
      'Format koordinat mutlak: 3° U, 101° T (Latitud dahulu, kemudian Longitud).'
    ],
    glossary: [
      { term: 'bearing sudutan', en: 'clockwise compass bearing from North' },
      { term: 'kedudukan relatif', en: 'relative location (using a reference point)' },
      { term: 'kedudukan mutlak', en: 'absolute location (latitude & longitude)' },
      { term: 'Garisan Khatulistiwa', en: 'Equator (0° latitude)' }
    ],
    keywords: ['geografi', 'arah', 'utara', 'selatan', 'timur', 'barat', 'tenggara', 'bearing', 'kompas', 'latitud', 'longitud', 'khatulistiwa', 'koordinat']
  },
  {
    id: 'lib_s_geo_02',
    yearLevel: 'Tingkatan 1',
    subject: 'Geografi',
    curriculum: 'KP2027',
    textbookRef: 'Geografi Tingkatan 1 Bab 1 & 2: Kedudukan – latitud dan longitud (KP2027 belum disahkan)',
    chapter: 'Kedudukan: Latitud dan Longitud',
    pages: 'belum disahkan',
    lessonIds: ['s_geo_02'],
    summary: 'Garisan latitud dan garisan longitud, had nilainya, dan cara menggabungkan kedua-duanya untuk menyatakan kedudukan sesuatu tempat dengan tepat.',
    keyPoints: [
      'Garisan latitud melintang pada peta dunia. Nilainya paling besar 90°.',
      'Garisan longitud menegak pada peta dunia. Nilainya paling besar 180°.',
      'Setiap nilai memerlukan nombor dan huruf arah.',
      'Dalam kedudukan mutlak, latitud ditulis dahulu, kemudian longitud.'
    ],
    examples: [
      'Nilai 95° tidak boleh menjadi latitud, tetapi boleh menjadi longitud.',
      'Jika selang garisan ialah 5°, garisan keempat dari sifar bernilai 20°.'
    ],
    glossary: [
      { term: 'garisan latitud (lintang)', en: 'line of latitude' },
      { term: 'garisan longitud (bujur)', en: 'line of longitude' },
      { term: 'Khatulistiwa', en: 'Equator' },
      { term: 'Meridian Pangkal', en: 'Prime Meridian' },
      { term: 'kedudukan mutlak', en: 'absolute location' }
    ],
    keywords: ['geografi', 'latitud', 'longitud', 'lintang', 'bujur', 'khatulistiwa', 'meridian pangkal', 'kedudukan mutlak']
  },
  {
    id: 'lib_s_zh_01',
    yearLevel: 'Tingkatan 1',
    subject: 'Chinese',
    curriculum: 'KP2027',
    textbookRef: 'Bahasa Cina Tingkatan 1 (bahasa kedua) — buku teks/unit belum disahkan',
    chapter: 'Self-introduction, days, clock time and dates',
    pages: 'belum disahkan',
    lessonIds: ['s_zh_01'],
    summary: 'Introduce yourself in Chinese (name, age, school year, hobby) and say days of the week, clock time and dates in the right order.',
    keyPoints: [
      'Self-introduction patterns: 我叫… (my name is…), 我今年…岁 (I am … years old), 我读… (I study in…), 我的爱好是… (my hobby is…).',
      'Days: 星期 + a number (Monday to Saturday); Sunday is 星期日 or 星期天. 今天 today, 明天 tomorrow, 昨天 yesterday.',
      'Clock time: number + 点 (o\u2019clock) + number + 分 (minutes); half past uses 半 after 点.',
      'Dates: month first, then day (…月…日), never the other way round.'
    ],
    examples: [
      '我叫小华，今年十一岁。(Wǒ jiào Xiǎo Huá, jīn nián shí yī suì. — My name is Xiao Hua, I am eleven.)',
      '星期六两点十分，我们在二月七日见面。(On Saturday at 2:10 we meet on 7 February.)'
    ],
    glossary: [
      { term: '自我介绍 (zì wǒ jiè shào)', en: 'self-introduction' },
      { term: '爱好 (ài hào)', en: 'hobby' },
      { term: '星期 (xīng qī)', en: 'week / day of the week' },
      { term: '时间 (shí jiān)', en: 'time' },
      { term: '日期 (rì qī)', en: 'date' }
    ],
    keywords: ['chinese', 'bahasa cina', 'self introduction', 'age', 'hobby', 'days', 'time', 'date', 'month']
  },
  {
    id: 'lib_s_zh_02',
    yearLevel: 'Tingkatan 1',
    subject: 'Chinese',
    curriculum: 'KP2027',
    textbookRef: 'Bahasa Cina Tingkatan 1 (bahasa kedua) — topik pilihan sendiri, buku teks/unit belum disahkan',
    chapter: 'My Family: people, jobs, age and likes',
    pages: 'belum disahkan',
    lessonIds: ['s_zh_02'],
    summary: 'Introduce the people in your family in Chinese and say what work they do, how old they are and what they like.',
    keyPoints: [
      '这是我的… (this is my…): the family word comes last.',
      '我家有…口人 gives the size of the whole family; 个 counts the people one by one.',
      'The opposite of 有 (have) is 没有, never 不有.',
      'A job comes after 是; a workplace goes between 在 and 工作; an age ends with 岁.'
    ],
    examples: [
      '我叔叔是记者。(Wǒ shūshu shì jì zhě. — My uncle is a reporter.)',
      '姑姑喜欢下棋。(My aunt likes to play chess.)'
    ],
    glossary: [
      { term: '家人 (jiā rén)', en: 'family members' },
      { term: '叔叔 (shū shu)', en: 'uncle (father’s side)' },
      { term: '记者 (jì zhě)', en: 'reporter' },
      { term: '工作 (gōng zuò)', en: 'work, job' },
      { term: '喜欢 (xǐ huan)', en: 'to like' }
    ],
    keywords: ['chinese', 'bahasa cina', 'family', 'jobs', 'age', 'likes', 'introduction']
  },
  {
    id: 'lib_s_sej_01',
    yearLevel: 'Tingkatan 1',
    subject: 'Sejarah',
    curriculum: 'KP2027',
    textbookRef: 'Sejarah Tingkatan 1 — Bab 1: Mengenali Sejarah',
    chapter: 'Bab 1: Konsep Masa, Sumber, Kaedah & Tafsiran Sejarah',
    pages: 'Bab 1',
    lessonIds: ['s_sej_01'],
    summary: 'Fahami asal-usul istilah sejarah, pandangan sejarawan, pembahagian masa SM/Masihi, sumber primer/sekunder, 3 kaedah penyelidikan, dan mengapa tafsiran sejarah boleh berbeza.',
    keyPoints: [
      'Asal perkataan: Arab "syajaratun" (pokok/salasilah); Yunani "historia" (penyelidikan); Herodotus = Bapa Sejarah.',
      'Ibn Khaldun: sejarah membicarakan masyarakat manusia dan perubahan peradaban. E.H. Carr: interaksi sejarawan dengan fakta.',
      'Masa: tahun SM datang sebelum tahun 1 M dan dikira menurun (750 SM berlaku lebih awal daripada 320 SM). Tahun M dikira menaik, bermula daripada satu kelahiran yang penting.',
      '3 Kaedah: Bertulis, Lisan (Persediaan → Rakaman → Memproses), Arkeologi (termasuk arkeologi bawah air & kaedah grid).',
      'Tafsiran sejarah berbeza disebabkan pemilihan sumber, sudut pandangan, dan tujuan penulisan — fakta mesti disemak silang.'
    ],
    examples: [
      'Peta asal & keris lama = Sumber Primer; Kamus sejarah & risalah muzium = Sumber Sekunder.',
      '750 SM → 320 SM → 45 M → 1400 M.'
    ],
    glossary: [
      { term: 'syajaratun', en: 'tree / lineage (Arabic root of sejarah)' },
      { term: 'SM', en: 'BCE: the years before year 1 M' },
      { term: 'tafsiran sejarah', en: 'historical interpretation' }
    ],
    keywords: ['sejarah', 'syajaratun', 'herodotus', 'ibn khaldun', 'sm', 'masihi', 'primer', 'sekunder', 'arkeologi', 'tafsiran', 'grid']
  },
  {
    id: 'lib_s_sej_02',
    yearLevel: 'Tingkatan 1',
    subject: 'Sejarah',
    curriculum: 'KP2027',
    textbookRef: 'Sejarah Tingkatan 1 Bab 2: Zaman Air Batu (susunan KSSM; KP2027 belum disahkan)',
    chapter: 'Bab 2: Zaman Air Batu dan Kesannya',
    pages: 'belum disahkan',
    lessonIds: ['s_sej_02'],
    summary: 'Fahami bagaimana suhu bumi yang jauh lebih rendah pada zaman purba mengubah rupa daratan, pergerakan haiwan dan cara hidup manusia awal di rantau kita.',
    keyPoints: [
      'Rantaian sebab dan akibat: suhu berubah, kemudian jumlah ais di daratan berubah, kemudian aras lautan berubah, akhirnya rupa daratan berubah.',
      'Jambatan darat ialah laluan kering yang muncul semasa zaman itu, contohnya di Selat Bering antara Siberia dengan Alaska.',
      'Adaptasi bermaksud menyesuaikan diri dengan persekitaran, contohnya berlindung di dalam gua dan menggunakan api.',
      'Bezakan keadaan SEMASA zaman itu dengan keadaan SELEPAS zaman itu berakhir.'
    ],
    examples: [
      'Selat Bering: kering semasa zaman itu, kini laut antara Siberia dengan Alaska.',
      'Gua dan api: dua cara manusia awal menghadapi cuaca pada zaman itu.'
    ],
    glossary: [
      { term: 'Zaman Air Batu', en: 'Ice Age' },
      { term: 'jambatan darat', en: 'land bridge' },
      { term: 'adaptasi', en: 'adaptation' },
      { term: 'hijrah', en: 'migration' }
    ],
    keywords: ['sejarah', 'zaman air batu', 'ice age', 'jambatan darat', 'adaptasi', 'hijrah', 'manusia awal']
  },
  {
    id: 'lib_s_rbt_01',
    yearLevel: 'Tingkatan 1',
    subject: 'RBT',
    curriculum: 'KP2027',
    textbookRef: 'RBT Tingkatan 1 — Bab 1: Pengenalan Kepada Reka Bentuk & Teknologi',
    chapter: 'Bab 1: Elemen, Prinsip, Invensi, Inovasi & Etika Reka Bentuk',
    pages: 'Bab 1',
    lessonIds: ['s_rbt_01'],
    summary: 'Bezakan invensi dan inovasi, gunakan 7 elemen dan prinsip reka bentuk, fahami ergonomik, etika reka bentuk, dan teknik binaan objek asas.',
    keyPoints: [
      'Invention (Invensi) = brand-new product never seen before. Innovation (Inovasi) = upgrading/improving an existing product.',
      'Concrete design = something you can hold or touch (spoon, bag). Abstract design = something you cannot touch, such as a service or a system.',
      '7 Design Elements: Line, Shape (2D), Form (3D), Texture, Size, Colour, Space.',
      'Design Principles: Balance, Repetition, Contrast (e.g. a white star on a black cap), Unity, Harmony, Simplicity.',
      'Basic Construction Techniques: Pembenaman (embedding), Pembuangan (subtraction: taking material away), Penyatuan (union/joining), Peleraian (separation).',
      'Ergonomics = designing for human comfort & safety. Ethics = originality, safety, eco-sustainability.'
    ],
    examples: [
      'Adding a small light to a pen → Innovation.',
      'Cutting a round hole in a board so it can hang on a hook → Subtraction (Pembuangan).'
    ],
    keywords: ['rbt', 'invention', 'innovation', 'elements', 'principles', 'contrast', 'balance', 'texture', 'ergonomics', 'ethics', 'pembuangan', 'penyatuan']
  },
  {
    id: 'lib_s_ask_01',
    yearLevel: 'Tingkatan 1',
    subject: 'ASK',
    curriculum: 'KP2027',
    textbookRef: 'Asas Sains Komputer Tingkatan 1 — Bab 1 & 2: Pemikiran Komputasional & Perwakilan Data',
    chapter: 'Bab 1 & 2: Computational Thinking & Binary Numbers',
    pages: 'Bab 1–2',
    lessonIds: ['s_ask_01'],
    summary: 'Apply the 4 pillars of Computational Thinking, write clear step-by-step algorithms, and convert between 4-bit binary (base 2) and decimal (base 10).',
    keyPoints: [
      '4 CT Techniques: Decomposition (break big problem into parts), Pattern Recognition (spot repeats), Abstraction (keep key details, drop clutter), Generalisation (reusable rule/model).',
      'Algorithm = clear, ordered step-by-step instructions. Debugging = finding and fixing errors.',
      'Binary (Base 2) uses only 0 (OFF) and 1 (ON). 1 byte = 8 bits.',
      '4-bit place values from left to right: 8 — 4 — 2 — 1. A bit that is 1 adds its place value; a bit that is 0 adds nothing. A fifth bit on the left is worth double the 8.'
    ],
    examples: [
      'Binary 10100 → the bits for 16 and 4 are ON → 16 + 4 = 20.',
      'Decimal 17 → 16 + 1 → Binary 10001.'
    ],
    keywords: ['ask', 'computational thinking', 'decomposition', 'pattern', 'abstraction', 'generalisation', 'algorithm', 'debug', 'binary', 'bit', 'byte', 'decimal']
  },
  {
    id: 'lib_s_eng_01',
    yearLevel: 'Tingkatan 1',
    subject: 'English',
    curriculum: 'KP2027',
    textbookRef: 'Form 1 English (CEFR Pulse 2 Aligned) — Reading, Tenses & Connectors',
    chapter: 'Unit 1: Tenses, Subject-Verb Agreement, Connectors & Reading Skills',
    pages: 'Unit 1',
    lessonIds: ['s_eng_01'],
    summary: 'Keep tenses consistent, match head subjects with verbs, choose accurate connectors for reason/contrast/result, and use context clues when reading.',
    keyPoints: [
      'Past Simple: use for finished past time markers ("yesterday", "last Saturday", "last month") — e.g. run → ran, grow → grew.',
      'Connectors: because (reason), so (result), although (contrast between two opposing ideas).',
      'Subject-Verb Agreement: find the true head subject before "of" ("The colour of the walls LOOKS pale"; "Each of the players WEARS a cap").',
      'Quantifiers: "many" for countable nouns (chairs, coins); "much" for uncountable nouns (rice, sugar).',
      'Reading tip: use nearby examples or definitions in the sentence as context clues for unfamiliar vocabulary.'
    ],
    examples: [
      'Although the soup was very hot, she finished it quickly. (Contrast)',
      'He wore a thick jacket because the room was cold. (Reason)'
    ],
    keywords: ['english', 'tense', 'past simple', 'although', 'because', 'so', 'agreement', 'many', 'much', 'summary', 'context clues']
  },
  {
    id: 'lib_s_eng_02',
    yearLevel: 'Tingkatan 1',
    subject: 'English',
    curriculum: 'KP2027',
    textbookRef: 'Form 1 English Textbook Unit 2: storytelling and reading inference (KP2027, not confirmed)',
    chapter: 'Unit 2: Telling a Story & Reading Between the Lines',
    pages: 'belum disahkan',
    lessonIds: ['s_eng_02'],
    summary: 'Use two past tenses to tell a story, talk about what people were able to do in the past, and find what a writer means but does not say.',
    keyPoints: [
      'Past Continuous (was or were + -ing) gives the background: a longer action in progress.',
      'Past Simple gives the event: a short, complete action that moves the story on.',
      'For past ability, use the past form of "can" and keep the next verb plain.',
      'An inference needs proof: point to the words in the text that support your idea.'
    ],
    examples: [
      'I was walking past the market when I saw a snake. (background, then event)',
      '"Farah marched out and slammed the door." The clues show that she was angry.'
    ],
    glossary: [
      { term: 'background action', en: 'an action already in progress when something else happens' },
      { term: 'event', en: 'a short, complete action in a story' },
      { term: 'infer', en: 'to work out something the writer does not say' },
      { term: 'clue', en: 'a word or detail that helps you prove an idea' },
      { term: 'purpose', en: 'the reason why a writer writes a text' },
      { term: 'ability', en: 'what a person is able to do' }
    ],
    keywords: ['english', 'past continuous', 'past simple', 'when', 'while', 'storytelling', 'inference', 'clues']
  }
]

export function libraryFor(yearLevel: string): LibraryResponse {
  const vault = VAULTS[yearLevel] ?? VAULTS['Standard 4']
  return {
    yearLevel,
    vaultUrl: vault.url,
    vaultLabel: vault.label,
    entries: ENTRIES.filter((e) => e.yearLevel === yearLevel)
  }
}
