export type ReadingStep={
  label:string,
  cue:string,
  example:string
}

export type ReadingCard={
  topic:string,
  angle:string,
  read:ReadingStep,
  picture:ReadingStep,
  tell:ReadingStep,
  source?:'gemini'|'guide'
}

type ConcreteTriple={
  angle:string,
  readCue:string,
  readExample:string,
  pictureCue:string,
  pictureExample:string,
  tellCue:string,
  tellExample:string
}

type LessonExampleSet={
  shortTopic:string,
  cards:ConcreteTriple[]
}

export const STEP_LABELS={
  read:'📖 1. How to Read',
  picture:'🎨 2. How to Picture',
  tell:'🗣️ 3. How to Tell Your Friend (Book Closed)'
} as const

export const LESSON_EXAMPLES:Record<string,LessonExampleSet>={
  j_eng_01:{
    shortTopic:'Countries & Nationalities',
    cards:[
      {
        angle:'Everyday Life',
        readCue:'Find the country and the word for its people.',
        readExample:'Japan → Japanese',
        pictureCue:'Imagine a little cartoon.',
        pictureExample:'🇯🇵 A boy waves a flag and says, "I’m Japanese!"',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Japan is the country, and its people are Japanese."'
      },
      {
        angle:'Sports Jersey',
        readCue:'Look at the country name and the player word.',
        readExample:'Brazil → Brazilian',
        pictureCue:'Picture a football match on TV.',
        pictureExample:'⚽ A player in a yellow shirt scores for Brazil — he is Brazilian!',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"A player from Brazil is called Brazilian."'
      },
      {
        angle:'Food & Friends',
        readCue:'Spot the place word and the people word.',
        readExample:'Korea → Korean',
        pictureCue:'Picture a friend sharing lunch.',
        pictureExample:'🍜 Your friend from Korea brings Korean noodles to school.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"People and food from Korea are called Korean."'
      }
    ]
  },
  j_eng_02:{
    shortTopic:'My Week: Days, Times & Questions',
    cards:[
      {
        angle:'Day, Time or Part of the Day?',
        readCue:'Look at the word after the gap. Is it a day, a clock time or a part of the day?',
        readExample:'Farid swims on Thursday.',
        pictureCue:'Picture a calendar, a clock and a sunrise.',
        pictureExample:'📅 Calendar, 🕐 clock, 🌅 sunrise: each one has its own small word.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I check what kind of time it is before I choose the small word."'
      },
      {
        angle:'Past or To?',
        readCue:'Ask: have the minutes gone by, or are they still left before the next hour?',
        readExample:'A clock shows 1:45 → a quarter to two.',
        pictureCue:'Picture the long hand going down one side of the clock and up the other.',
        pictureExample:'🕒 Going down = past. Going up = to the next hour.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I say past after the hour and to before the next hour."'
      },
      {
        angle:'The Helper Does the Work',
        readCue:'After the helper in a question, the main verb stays plain.',
        readExample:'Does Hana cycle to the park?',
        pictureCue:'Picture the helper carrying the letter s in a bag.',
        pictureExample:'🎒 The helper has the s, so the verb has nothing extra to carry.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"When there is a helper, the main verb stays plain."'
      }
    ]
  },
  j_eng_03:{
    shortTopic:'School Subjects & How Often',
    cards:[
      {
        angle:'Favourite Subject',
        readCue:'Find the subject. Then look for the reason.',
        readExample:'My favourite subject is BM because I like reading stories.',
        pictureCue:'Picture the lesson you like most.',
        pictureExample:'📖 Hana holds a storybook and smiles.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I name my subject, and then I tell you why I like it."'
      },
      {
        angle:'Read the Timetable',
        readCue:'Put your finger on the day. Read only that line.',
        readExample:'Thursday: English, PE.',
        pictureCue:'Picture a timetable on the wall.',
        pictureExample:'🗓️ A finger slides along the line for Thursday.',
        tellCue:'Tell a friend what you do.',
        tellExample:'"I find the day first, and then I read the lessons next to it."'
      },
      {
        angle:'Count, Then Speak',
        readCue:'Count the days. Then look at the end of the sentence.',
        readExample:'Hana borrows comics twice a week.',
        pictureCue:'Picture a calendar with ticks.',
        pictureExample:'✅ Monday and Thursday have a tick. The other days are empty.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I count the ticks, and I put the counting words last."'
      }
    ]
  },
  j_math_01:{
    shortTopic:'Equivalent Fractions',
    cards:[
      {
        angle:'Pizza Slices',
        readCue:'Check if two fractions cover the same amount.',
        readExample:'1/6 = 2/12 (same size portion, just smaller slices)',
        pictureCue:'Picture two same-size pizzas.',
        pictureExample:'🍕 Pizza A has 1 slice out of 6. Pizza B is cut into 12 slices — 2 slices cover the exact same amount!',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Cutting equal slices into smaller pieces keeps the total amount the same."'
      },
      {
        angle:'Chocolate Bar',
        readCue:'Multiply top and bottom by the same number.',
        readExample:'1/3 × 2/2 = 2/6',
        pictureCue:'Picture snapping a chocolate bar.',
        pictureExample:'🍫 One big block out of 3 is the exact same size as 2 small blocks out of 6.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"When you multiply top and bottom by the same number, the fraction stays equal."'
      },
      {
        angle:'Water Bottle',
        readCue:'Compare the shaded height of the whole bar.',
        readExample:'3/7 = 6/14 (both reach the same water line)',
        pictureCue:'Picture two twin bottles filled to the same mark.',
        pictureExample:'💧 Bottle 1 has 7 marks (filled to 3). Bottle 2 has 14 marks (filled to 6). Same water!',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Two fractions are equal if they fill up the exact same part of the whole."'
      }
    ]
  },
  j_math_02:{
    shortTopic:'Comparing Fractions & Mixed Numbers',
    cards:[
      {
        angle:'Make the Parts the Same Size',
        readCue:'Look at the bottom numbers first. If they are different, change them to match.',
        readExample:'Halves and sixths: cut each half into 3 equal parts, and now both are sixths.',
        pictureCue:'Picture same-size chocolate bars cut in different ways.',
        pictureExample:'🍫 Cut all the bars into pieces of the same size, then count the pieces.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I make the bottom numbers the same before I compare."'
      },
      {
        angle:'Fill the Wholes',
        readCue:'Ask: how many parts make one whole? Fill as many wholes as you can.',
        readExample:'Ninths: every 9 parts fill one whole, and the parts left over stay as ninths.',
        pictureCue:'Picture filling egg trays one at a time.',
        pictureExample:'🥚 Full trays are the whole number. The tray that is not full is the fraction.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I fill the wholes first, and then I count the parts left over."'
      },
      {
        angle:'Break the Wholes Up',
        readCue:'To make an improper fraction, cut every whole into parts and count all the parts.',
        readExample:'Each whole pizza cut into ninths gives 9 more parts to count.',
        pictureCue:'Picture opening every full tray and counting all the eggs.',
        pictureExample:'🍕 Parts from the wholes + the extra parts = the top number.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I count all the parts, and the bottom number stays the same."'
      }
    ]
  },
  j_math_03:{
    shortTopic:'Whole Numbers up to 100 000',
    cards:[
      {
        angle:'Every Digit Has a Home',
        readCue:'Name the places from the right: ones, tens, hundreds, thousands, ten thousands.',
        readExample:'In 32 486, the 2 is in the thousands place.',
        pictureCue:'Picture five houses in a row, one for each place.',
        pictureExample:'🏠 A zero lives in a house too. It keeps the place, so the others do not move.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"The place of a digit tells me what it is worth."'
      },
      {
        angle:'Find the Jump',
        readCue:'Ask: do the numbers go up or down? Which place changes?',
        readExample:'11 034, 11 134, 11 234: the hundreds digit goes up by one each time.',
        pictureCue:'Picture a frog that jumps the same distance every time.',
        pictureExample:'🐸 Same jump, same direction, every time.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I find the direction first, and then the size of the jump."'
      },
      {
        angle:'Stay or Go Up?',
        readCue:'Find the place you round to. Look at one digit only: the one on its right.',
        readExample:'82 563 to the nearest hundred: the 6 tells the 5 to go up.',
        pictureCue:'Picture a number standing on a hill between two flat places.',
        pictureExample:'⛰️ Less than halfway: roll back. Halfway or more: roll forward.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"The digit on the right tells me to stay or go up."'
      }
    ]
  },
  j_rbt_01:{
    shortTopic:'Workshop Safety',
    cards:[
      {
        angle:'Safe Clothes',
        readCue:'Check what keeps your hands and feet safe.',
        readExample:'Wear closed shoes and tie up long hair.',
        pictureCue:'Picture walking into a busy craft room.',
        pictureExample:'👟 Closed shoes protect your toes if a heavy tool drops on the floor!',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"We follow safety rules so nobody gets hurt while making projects."'
      },
      {
        angle:'Clean Tools',
        readCue:'Notice what to do after using sharp tools.',
        readExample:'Put scissors and hammers back in their box.',
        pictureCue:'Picture a neat, tidy workbench.',
        pictureExample:'🧰 Every tool has a home so nobody trips or grabs a sharp edge by mistake.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Keeping tools tidy stops accidents in the workshop."'
      },
      {
        angle:'Dry Floor',
        readCue:'Spot dangers before they cause a fall.',
        readExample:'Wipe up spilled glue or water right away.',
        pictureCue:'Picture a warning cone next to a puddle.',
        pictureExample:'⚠️ A dry floor keeps everyone walking safely without slipping.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Cleaning spills right away keeps the workshop safe for everyone."'
      }
    ]
  },
  j_rbt_02:{
    shortTopic:'Shapes, Forms & Combining Them',
    cards:[
      {
        angle:'Flat or Solid?',
        readCue:'Ask: does it have height, or only length and width?',
        readExample:'A page with a hexagon on it is a drawing. A honeycomb is a real object with height.',
        pictureCue:'Picture a round cake and the ring it leaves on the plate.',
        pictureExample:'🎂 The cake is a solid form. The ring on the plate is a flat shape.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I check for height before I say if it is flat or solid."'
      },
      {
        angle:'Feel the Surface',
        readCue:'Touch each part in your mind. Is it flat or does it bend round?',
        readExample:'A round cake has a level top and bottom, and its side bends all the way round.',
        pictureCue:'Picture your palm on different parts of an object.',
        pictureExample:'✋ Your whole palm rests on a flat face, but it has to bend on a curved surface.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I touch every part before I name the form."'
      },
      {
        angle:'Every Part Has a Job',
        readCue:'Split the product into parts. Ask what each part must do.',
        readExample:'In a model water tank, the hollow part holds water and the legs keep it up.',
        pictureCue:'Picture a doorstop under a door.',
        pictureExample:'🚪 A wooden wedge stays under the door, but a ball would not.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I choose each form for the job it must do."'
      }
    ]
  },
  j_moral_01:{
    shortTopic:'Saya dan Jiran',
    cards:[
      {
        angle:'Lihat, Fikir, Buat',
        readCue:'Look at the neighbour first. What is hard for them right now?',
        readExample:'Jiran mendukung bayi. Tangannya penuh. → Aisyah membuka pintu pagar.',
        pictureCue:'Picture three signs in a row: an eye, a thinking face and a hand.',
        pictureExample:'👀 Lihat → 🤔 fikir → 🤝 buat. Three small steps for a caring neighbour.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I look at what my neighbour needs before I act."'
      },
      {
        angle:'Selamat Dahulu',
        readCue:'Before you act, ask: can anyone get hurt?',
        readExample:'Ada kaca pecah di hadapan rumah jiran. → Siva tidak menyentuhnya. Dia memanggil bapanya.',
        pictureCue:'Picture a traffic light before every good deed.',
        pictureExample:'🚦 Red: danger, get a grown-up. Green: safe, go ahead.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"If it is dangerous, I get a grown-up."'
      },
      {
        angle:'Janji dan Tempat Bersama',
        readCue:'Ask: did I promise something? Will others use this place after me?',
        readExample:'Mei Ling menulis janjinya pada kalendar supaya dia tidak lupa.',
        pictureCue:'Picture a calendar with a star on the day of your promise.',
        pictureExample:'📅 A star on the calendar helps you to remember what you said.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I do what I said I would do, and I leave shared places nice for others."'
      }
    ]
  },
  j_pjpk_01:{
    shortTopic:'Senaman Selamat & Makanan Seimbang',
    cards:[
      {
        angle:'Awal dan Akhir Senaman',
        readCue:'Ask: is my body ready to start, and is it calm at the end?',
        readExample:'Farid mengangkat lutut, bermain sepak takraw, kemudian menggoyangkan kaki sambil bernafas dengan tenang.',
        pictureCue:'Picture a hill: walk up gently, reach the top, then come down gently.',
        pictureExample:'⛰️ Gentle start, busy middle, calm end.',
        tellCue:'Say the three parts of safe exercise in your own words.',
        tellExample:'"I start gently, then I play, and I slow down at the end."'
      },
      {
        angle:'Semak Dahulu',
        readCue:'Check what you wear, where you play and what you will drink.',
        readExample:'Lina menyemak kawasan permainan. Tiada kaca, lubang atau kenderaan di situ.',
        pictureCue:'Picture a checklist beside the playground.',
        pictureExample:'📋 Clothes, place, drink: tick each one before you play.',
        tellCue:'Tell someone how you check a place before you play.',
        tellExample:'"I look for sharp things, holes and cars before I start."'
      },
      {
        angle:'Pinggan yang Pelbagai',
        readCue:'Ask what job each food does. Then see if a job is missing.',
        readExample:'Spageti dibuat daripada gandum, jadi tugas utamanya memberikan tenaga.',
        pictureCue:'Picture a line across the middle of a plate, then share one side between two foods.',
        pictureExample:'🍽️ One side: kailan and watermelon. Other side: rice and tofu.',
        tellCue:'Explain why one kind of food is not enough.',
        tellExample:'"Each food group has its own job, so I need different kinds of food."'
      }
    ]
  },
  j_sci_01:{
    shortTopic:'Observing vs Guessing',
    cards:[
      {
        angle:'Using Your Senses',
        readCue:'An observation is ONLY what your 5 senses detect.',
        readExample:'"The grass is wet." (Observation — you see and feel it)',
        pictureCue:'Picture touching wet grass in the morning.',
        pictureExample:'👀 Eyes see water drops. ✋ Hand feels wet. Do NOT guess "it rained" yet!',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"An observation only tells what we directly see, hear, smell, touch, or taste."'
      },
      {
        angle:'Cold Drink Cup',
        readCue:'Separate what you see from the hidden reason.',
        readExample:'See: "Water drops on the cup." Guess: "Ice is inside."',
        pictureCue:'Picture a cold Milo cup on a table.',
        pictureExample:'🥤 Your eyes see tiny water drops on the outside — that is the observation!',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"We observe the clue first before we guess the reason."'
      },
      {
        angle:'Loud Sound',
        readCue:'Stick to the exact fact your ears hear.',
        readExample:'"I hear a loud boom outside." (Observation)',
        pictureCue:'Picture looking out the window during a storm.',
        pictureExample:'👂 Your ears hear a loud boom — that fact is an observation, not a guess.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Observations are real facts from our senses, without guessing."'
      }
    ]
  },
  j_sci_02:{
    shortTopic:'Breathing, Wastes & Reactions',
    cards:[
      {
        angle:'Air In, Air Out',
        readCue:'Inhale means breathe in. Exhale means breathe out.',
        readExample:'Smelling a jasmine flower = inhale. Blowing out a candle = exhale.',
        pictureCue:'Picture a balloon that grows and shrinks.',
        pictureExample:'🎈 Balloon grows = breathing in. Balloon shrinks = breathing out.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I inhale to bring air in and exhale to let air out."'
      },
      {
        angle:'Where Did the Waste Come From?',
        readCue:'Ask: did the body make this waste, or is it food that was not digested?',
        readExample:'Sweat = made by the body, so it is excretion.',
        pictureCue:'Picture two bins with different labels.',
        pictureExample:'🗑️ Bin 1: made by the body. Bin 2: food that could not be digested.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Excretion removes wastes that my body has made."'
      },
      {
        angle:'Notice, Then Act',
        readCue:'The stimulus comes first. The response comes after it.',
        readExample:'An ant bites your leg → you brush it away.',
        pictureCue:'Picture two dominoes: the first one pushes the second.',
        pictureExample:'🐜 Bite first, 🤚 brush second.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"A stimulus is what I notice, and a response is what I do about it."'
      }
    ]
  },
  j_sci_03:{
    shortTopic:'Fair Tests & Reading Data',
    cards:[
      {
        angle:'Read the Numbers Only',
        readCue:'Say what the numbers show. Do not add a reason or a guess.',
        readExample:'Kites: Saturday 6, Sunday 13 → “There were more kites on Sunday.”',
        pictureCue:'Picture two groups of kites in the sky.',
        pictureExample:'🪁 A small group on Saturday, a big group on Sunday. That is all the numbers tell you!',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I say what the numbers show, and I do not guess why."'
      },
      {
        angle:'Change, Measure, Keep',
        readCue:'Find three things: what is changed, what is measured, what is kept the same.',
        readExample:'Yeast test: change the yeast, measure the dough, keep the flour the same.',
        pictureCue:'Picture three bowls of dough on one shelf.',
        pictureExample:'🍞 Different spoons of yeast, the same flour, the same shelf.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I change one thing, measure one thing and keep the rest the same."'
      },
      {
        angle:'An Idea You Can Test',
        readCue:'A hypothesis names what you change and what you measure.',
        readExample:'“The more yeast in the dough, the higher it rises.”',
        pictureCue:'Picture a bridge between two signs.',
        pictureExample:'🌉 One sign says “yeast”, the other says “height”. The hypothesis is the bridge.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"A hypothesis is a statement that I can check with a test."'
      }
    ]
  },
  j_sej_01:{
    shortTopic:'Fakta Sejarah (History Facts)',
    cards:[
      {
        angle:'Real Past vs Story',
        readCue:'Check if an event really happened in the past.',
        readExample:'Tunku Abdul Rahman was our first Prime Minister = Real history (Fakta)',
        pictureCue:'Picture a real old photo in a museum.',
        pictureExample:'📷 Old photos and real dates prove it truly happened — not a fairy tale!',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"History is about real events from the past backed by proof."'
      },
      {
        angle:'Family Proof',
        readCue:'Look for real evidence from long ago.',
        readExample:'Grandpa’s old school photo = Sumber sejarah (evidence)',
        pictureCue:'Picture opening a family photo album.',
        pictureExample:'🖼️ A real photo or old coin shows us how people truly lived long ago.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Real objects and photos from the past help us prove history."'
      },
      {
        angle:'Timeline Order',
        readCue:'Put past events in order from oldest to newest.',
        readExample:'Born (2016) → Started school (2023) → Std 4 (2027)',
        pictureCue:'Picture stepping stones along a straight line.',
        pictureExample:'👣 Each step shows what happened first, next, and last.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"A timeline puts real past events in order from earliest to latest."'
      }
    ]
  },
  j_sej_02:{
    shortTopic:'Saya dan Keluarga',
    cards:[
      {
        angle:'Soalan, Rekod, Tarikh',
        readCue:'Ask first: what do I want to know? Then find the record that keeps it.',
        readExample:'Bila Siva mula belajar piano? → Resit pertama kelas piano → bulan Mac.',
        pictureCue:'Picture a detective with a magnifying glass over a receipt.',
        pictureExample:'🔍 Question → record → date. Three small steps for a history detective.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I look for a record that answers my question."'
      },
      {
        angle:'Sebelum dan Selepas',
        readCue:'Look for the time words. The first sentence is not always the first event.',
        readExample:'Kucing tiba di rumah → kucing beranak → anak kucing diberikan kepada jiran.',
        pictureCue:'Picture three train coaches. Each event sits in its own coach.',
        pictureExample:'🚂 The earliest event sits in the first coach.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I use sebelum and selepas to put events in order."'
      },
      {
        angle:'Baca Salasilah',
        readCue:'Start from the child. Go up to a parent, then sideways or up again.',
        readExample:'Mei Ling → bapanya → kakak bapanya, Puan Lim. Mei Ling ialah anak saudara Puan Lim.',
        pictureCue:'Picture a tree with a row of leaves for each generation.',
        pictureExample:'🌳 One row, one generation. Brothers and sisters share a row.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I follow the lines to see who is whose child."'
      }
    ]
  },
  j_zh_01:{
    shortTopic:'认读词语 (Chinese Place Words)',
    cards:[
      {
        angle:'Two Characters = One Place',
        readCue:'Join two small Chinese words to make a place name.',
        readExample:'山 (mountain) + 洞 (hole) = 山洞 (shān dòng · cave)',
        pictureCue:'Picture a dark hole in the side of a mountain.',
        pictureExample:'🦇 A hole in a mountain where bats sleep = 山洞 (cave)!',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Two Chinese characters join together to name a place, like 山洞 for cave."'
      },
      {
        angle:'Clue Inside the Word',
        readCue:'Spot the key character that gives the meaning.',
        readExample:'竹 (bamboo) + 林 (forest) = 竹林 (zhú lín · bamboo forest)',
        pictureCue:'Picture tall green bamboo all around you.',
        pictureExample:'🎋 See the word 竹 (bamboo) + 林 (forest)? That means a bamboo forest!',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Looking at each character helps us guess what the place word means."'
      },
      {
        angle:'Everyday Signboard',
        readCue:'Read the pair of characters out loud with Pinyin.',
        readExample:'鞋 (shoe) + 店 (shop) = 鞋店 (xié diàn · shoe shop)',
        pictureCue:'Picture a shop window full of shoes.',
        pictureExample:'👟 The shop where people buy new shoes is 鞋店 (shoe shop).',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Matching the character meaning to a picture helps me remember Chinese words."'
      }
    ]
  },
  j_zh_02:{
    shortTopic:'Where I Live',
    cards:[
      {
        angle:'What Do People Do There?',
        readCue:'Think of what people do at the place, then read its whole name.',
        readExample:'面包店 = bakery · 电影院 = cinema',
        pictureCue:'Picture a row of buildings with name signs.',
        pictureExample:'🎬 Films inside? Then it is the 电影院.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I think of what people do at a place, and then I read its whole name."'
      },
      {
        angle:'Where Is It?',
        readCue:'Say the thing, then 在, then the other thing, then the position word.',
        readExample:'猫在床下面。(The cat is under the bed.)',
        pictureCue:'Picture a cat hiding under a bed.',
        pictureExample:'🐱 Cat + 在 + bed + under: the position word comes last.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"In Chinese, the position word comes at the end."'
      },
      {
        angle:'How Do People Go?',
        readCue:'Say the person, then the transport, then 去, then the place.',
        readExample:'The order is: who + how + 去 + where.',
        pictureCue:'Picture an arrow from a person to the seaside.',
        pictureExample:'🧍➡️🏖️ Who, how, 去, where.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I say how I travel before I say where I am going."'
      }
    ]
  },
  s_ask_01:{
    shortTopic:'Breaking Big Problems Down',
    cards:[
      {
        angle:'Daily Chore',
        readCue:'Big tasks become easy when split into small parts.',
        readExample:'Clean room → 1) Make bed · 2) Sort desk · 3) Sweep floor',
        pictureCue:'Picture checking off 3 tiny boxes instead of 1 giant mess.',
        pictureExample:'✅ Solving 3 small jobs one by one beats staring at 1 huge job.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Splitting one big problem into smaller tasks makes it easier to solve."'
      },
      {
        angle:'Cooking Recipe',
        readCue:'Notice how one meal breaks into clear mini-steps.',
        readExample:'Make sandwich → Toast bread · Add egg · Cut in half',
        pictureCue:'Picture a chef following 3 separate mini-stations.',
        pictureExample:'🥪 Each mini-step is simple and easy to test on its own.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Breaking a big goal into small pieces lets us tackle each part clearly."'
      },
      {
        angle:'Game Design',
        readCue:'See how teams divide one game into separate modules.',
        readExample:'Build game → Player movement · Scoreboard · Sound effects',
        pictureCue:'Picture 3 puzzle pieces snapping together into one game.',
        pictureExample:'🎮 If the score breaks, you only fix the scoreboard piece!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Dividing a big system into small parts makes building and fixing much faster."'
      }
    ]
  },
  j_bm_01:{
    shortTopic:'Kata Nama & Penjodoh Bilangan',
    cards:[
      {
        angle:'Nama Umum vs Nama Khusus',
        readCue:'Ask: is this a name for many things, or the name of one special thing?',
        readExample:'"gunung" = nama umum (am) · "Gunung Ledang" = nama khusus (khas)',
        pictureCue:'Picture a signboard with a place name on it.',
        pictureExample:'🪧 A name on a signboard belongs to one special place → it starts with a capital letter.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"A proper noun names one special person, place, day or month, so it starts with a capital letter."'
      },
      {
        angle:'Manusia, Haiwan atau Benda?',
        readCue:'Before choosing the counting word, ask what kind of noun it is.',
        readExample:'"jururawat" → manusia · "itik" → haiwan · "kapal" → benda',
        pictureCue:'Picture sorting word cards into boxes: people, animals, things.',
        pictureExample:'📦 People, animals and things each have their own counting word.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I first check if the noun is a person, an animal or a thing, then pick the counting word."'
      },
      {
        angle:'Bentuk Benda',
        readCue:'For things, look at the shape: long, thin, big or round.',
        readExample:'"pembaris" → panjang · "tuala" → nipis · "kapal" → besar',
        pictureCue:'Picture holding a ruler and a towel side by side.',
        pictureExample:'📏 A long ruler and a thin towel need different counting words.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"For things, the shape and size tell me which counting word to use."'
      }
    ]
  },
  j_bm_02:{
    shortTopic:'Kata Ganti Nama & Kata Kerja',
    cards:[
      {
        angle:'Siapa Bercakap?',
        readCue:'Ask: who is speaking, who is listening, and who is the story about?',
        readExample:'"Kak Lina rajin. Kak Lina mengemas bilik." → ganti nama yang kedua supaya tidak berulang.',
        pictureCue:'Picture a group talking: a speaker, a listener, and a person far away.',
        pictureExample:'🗣️ Speaker, 👂 listener, 👉 the one in the story: each has its own word.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I choose the word by asking who speaks, who listens and who the story is about."'
      },
      {
        angle:'Huruf Pertama Kata Dasar',
        readCue:'Look at the first letter of the root word before you add the prefix.',
        readExample:'baca → membaca · tendang → menendang',
        pictureCue:'Picture the prefix as a hook that must fit the first letter.',
        pictureExample:'🪝 Some first letters stay; others drop off when the hook is joined.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"The first letter of the root word decides the shape of the prefix."'
      },
      {
        angle:'Perlu Objek atau Tidak?',
        readCue:'After the verb, ask "apa?". Does the sentence need the answer?',
        readExample:'"Raju menendang bola." (ada objek) · "Buah kelapa itu jatuh." (tiada objek)',
        pictureCue:'Picture an arrow from the action to the thing that receives it.',
        pictureExample:'➡️ Arrow lands on something = transitif. No arrow needed = tak transitif.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"A transitive verb needs an object, but an intransitive verb is already complete."'
      }
    ]
  },
  s_zh_01:{
    shortTopic:'自我介绍与时间 (Me, Days & Time)',
    cards:[
      {
        angle:'Name and Age',
        readCue:'Say your name first, then your age.',
        readExample:'我叫小华。我今年十一岁。(My name is Xiao Hua. I am eleven.)',
        pictureCue:'Picture standing up on the first day of class.',
        pictureExample:'🙋 Name first, then age — 叫 for the name, 岁 after the age number.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I introduce myself with my name, my age, my school year and my hobby, in that order."'
      },
      {
        angle:'Days of the Week',
        readCue:'Put a number after 星期 to name the day.',
        readExample:'星期六 = Saturday · 星期日 / 星期天 = Sunday',
        pictureCue:'Picture a calendar with seven boxes in a row.',
        pictureExample:'📅 Monday starts with 1; just count along the row.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"Days of the week are 星期 plus a number, except Sunday."'
      },
      {
        angle:'Time and Date Order',
        readCue:'Big unit first: month before day, hour before minute.',
        readExample:'二月七日 = 7 February · 两点十分 = 2:10',
        pictureCue:'Picture a clock next to a calendar page.',
        pictureExample:'🕑 Hour (点) then minutes (分); month (月) then day (日).',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"In Chinese the bigger unit comes first, so the month comes before the day."'
      }
    ]
  },
  s_zh_02:{
    shortTopic:'我的家人 (My Family)',
    cards:[
      {
        angle:'Introduce a Person',
        readCue:'Say 这是, then 我的, then the family word.',
        readExample:'这是我的叔叔。(This is my uncle.)',
        pictureCue:'Picture holding a photo and pointing at one face.',
        pictureExample:'📷 Point (这是), whose (我的), who (叔叔).',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I say this is, then my, and then the family word."'
      },
      {
        angle:'Count the Family',
        readCue:'Count everyone who lives at home, and count yourself too.',
        readExample:'我家有…口人: put the number before 口人.',
        pictureCue:'Picture everyone sitting round the dinner table.',
        pictureExample:'🍚 Every chair with a person counts, and yours counts too.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"I count every person at home, and I do not forget myself."'
      },
      {
        angle:'Job and Workplace',
        readCue:'Use 是 before the job, and 在 before the place.',
        readExample:'我叔叔是记者。(My uncle is a reporter.)',
        pictureCue:'Picture a name tag and a building.',
        pictureExample:'🏷️ Name tag = 是. 🏢 Building = 在.',
        tellCue:'Say it in one simple sentence.',
        tellExample:'"The word 是 goes with the job, and the word 在 goes with the place."'
      }
    ]
  },
  s_bm_01:{
    shortTopic:'Kata Sendi Nama (Prepositions)',
    cards:[
      {
        angle:'Tempat (Place)',
        readCue:'Check what word comes right after the blank.',
        readExample:'"di rumah" — guna "di" untuk tempat (place).',
        pictureCue:'Picture a map pin sitting on a house.',
        pictureExample:'📍 Rumah = tempat → jadi kita guna kata sendi "di".',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"We check whether the word after the blank is a place, time, or direction."'
      },
      {
        angle:'Arah (Direction)',
        readCue:'Match moving toward a place with "ke".',
        readExample:'"ke perpustakaan" — bergerak menuju satu tempat.',
        pictureCue:'Picture an arrow pointing toward the library door.',
        pictureExample:'➡️ Ada pergerakan menuju tempat → guna "ke".',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Use ke when someone moves toward a place, and di when they stay at a place."'
      },
      {
        angle:'Asal (Origin)',
        readCue:'Match starting point of place or time with "dari".',
        readExample:'"dari Ipoh" — datang dari satu tempat.',
        pictureCue:'Picture a van leaving Ipoh.',
        pictureExample:'🚐 Keluar dari tempat asal → guna "dari" (bukan "daripada").',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"The word right after the blank tells us which kata sendi nama fits."'
      }
    ]
  },
  s_bm_02:{
    shortTopic:'Kata Hubung & Kata Adjektif',
    cards:[
      {
        angle:'Maksud Dahulu',
        readCue:'Read both parts first. Ask how they are linked.',
        readExample:'"Adik menangis kerana jarinya luka." → Jari yang luka ialah sebab.',
        pictureCue:'Picture a bridge between two islands.',
        pictureExample:'🌉 Kata hubung ialah jambatan antara dua bahagian ayat.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"I find the link in meaning first, then I choose the joining word."'
      },
      {
        angle:'Uji "Sangat"',
        readCue:'Put "sangat" in front of a word to test it.',
        readExample:'"sangat kemas" → boleh · "sangat almari" → tidak boleh',
        pictureCue:'Picture a label stuck on an object.',
        pictureExample:'🏷️ Kata adjektif ialah label pada benda, contohnya "bilik kemas".',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"If the word still sounds right after sangat, it describes something."'
      },
      {
        angle:'Satu Sudah Cukup',
        readCue:'Count the degree words. One adjective needs only one.',
        readExample:'"sangat laju" betul · "laju sekali" betul · dua penanda serentak salah',
        pictureCue:'Picture one head wearing two hats.',
        pictureExample:'🎩 Satu kepala, satu topi. Satu kata adjektif, satu penanda darjah.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"I keep one degree word and take the other one away."'
      }
    ]
  },
  s_eng_01:{
    shortTopic:'Past Tense Time Clues',
    cards:[
      {
        angle:'Time Clue First',
        readCue:'Spot the finished-time clue before picking the verb.',
        readExample:'"Yesterday" → Ali played football. (finished = past tense)',
        pictureCue:'Picture a calendar page already crossed off.',
        pictureExample:'📅 Yesterday is over and done → verb changes to past tense ("played").',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"A finished time clue like yesterday tells me to use the past tense verb."'
      },
      {
        angle:'Last Night Scene',
        readCue:'Match a finished action with its past verb form.',
        readExample:'"Last night" → We ate dinner at 7 p.m.',
        pictureCue:'Picture empty plates after last night’s meal.',
        pictureExample:'🍽️ The meal already finished → use "ate", not "eat".',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"When the time word shows the action is finished, the verb must be in past tense."'
      },
      {
        angle:'Two Days Ago',
        readCue:'Watch for the word "ago" as a past-tense signal.',
        readExample:'"Two days ago" → She cooked fried rice.',
        pictureCue:'Picture a clock rewinding back two days.',
        pictureExample:'⏪ "Ago" always points to the past → use "cooked".',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Words like ago or last week signal that the verb needs past tense."'
      }
    ]
  },
  s_eng_02:{
    shortTopic:'Story Tenses & Hidden Clues',
    cards:[
      {
        angle:'Background or Event?',
        readCue:'Ask which action was already in progress and which one was short.',
        readExample:'I was walking past the market when I saw a snake.',
        pictureCue:'Picture a long road with one sudden surprise on it.',
        pictureExample:'🐍 Long road = background action. Snake = short event.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"The longer action takes was or were with -ing, and the short event takes the Past Simple."'
      },
      {
        angle:'Be a Text Detective',
        readCue:'Collect the actions in the text before you name a feeling.',
        readExample:'"Farah marched out and slammed the door." → She was angry.',
        pictureCue:'Picture a detective with a magnifying glass over the page.',
        pictureExample:'🔍 Marched + slammed = two clues for one feeling.',
        tellCue:'Say how you prove an answer.',
        tellExample:'"I point to the words in the text that prove my idea."'
      },
      {
        angle:'Proof or Guess?',
        readCue:'Test each idea: does the text support it, go against it, or say nothing?',
        readExample:'"Farah hated the food" → no food in the text, so it is only a guess.',
        pictureCue:'Picture two boxes with the labels Proof and Guess.',
        pictureExample:'📦 Clue in the text → Proof box. No clue → Guess box.',
        tellCue:'Say why a guess is not enough.',
        tellExample:'"An idea can sound true, but without a clue in the text it is only a guess."'
      }
    ]
  },
  s_geo_01:{
    shortTopic:'Compass Directions (Arah Mata Angin)',
    cards:[
      {
        angle:'Opposite Pairs',
        readCue:'Main compass points sit in opposite pairs.',
        readExample:'East (Timur) ↔ West (Barat)',
        pictureCue:'Picture facing the morning sunrise.',
        pictureExample:'🌅 Sun rises in the East in front of you — West is straight behind your back!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Every main compass direction has an exact opposite partner across the compass."'
      },
      {
        angle:'Clockwise Loop',
        readCue:'Read the 4 main points clockwise around the compass.',
        readExample:'N (Utara) → E (Timur) → S (Selatan) → W (Barat)',
        pictureCue:'Picture a clock face: 12, 3, 6, 9.',
        pictureExample:'🧭 12 = North, 3 = East, 6 = South, 9 = West.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"The 4 main compass points go clockwise like 12, 3, 6, and 9 on a clock."'
      },
      {
        angle:'Classroom Map',
        readCue:'Use one known direction to find the other three.',
        readExample:'Face East → Left hand = North · Right hand = South',
        pictureCue:'Picture standing with your arms stretched out wide.',
        pictureExample:'🧍 Once you know one direction, every opposite and side direction locks in!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Knowing one compass direction lets you find the opposite and side directions."'
      }
    ]
  },
  s_geo_02:{
    shortTopic:'Latitud & Longitud',
    cards:[
      {
        angle:'Melintang atau Menegak?',
        readCue:'Latitud melintang seperti anak tangga. Longitud menegak dari atas ke bawah.',
        readExample:'Latitud: paling besar 90° · Longitud: paling besar 180°',
        pictureCue:'Bayangkan sebuah tangga di sebelah ulas limau.',
        pictureExample:'🪜 Anak tangga = latitud. 🍊 Garisan antara ulas = longitud.',
        tellCue:'Terangkan peraturan ini dalam satu ayat.',
        tellExample:'"Garisan latitud melintang, manakala garisan longitud menegak."'
      },
      {
        angle:'Mula dari Sifar',
        readCue:'Mulakan kiraan pada garisan 0°, kemudian tambah satu selang bagi setiap garisan.',
        readExample:'Selang 5°, garisan keempat: 5°, 10°, 15°, 20°',
        pictureCue:'Bayangkan anda memanjat tangga, bermula dari lantai.',
        pictureExample:'🪜 Lantai ialah sifar. Setiap anak tangga menambah satu selang.',
        tellCue:'Terangkan peraturan ini dalam satu ayat.',
        tellExample:'"Saya mula mengira dari sifar dan menambah selang setiap kali."'
      },
      {
        angle:'Gabungkan Dua Nilai',
        readCue:'Baca latitud dahulu, kemudian longitud. Tulis huruf arah pada setiap nilai.',
        readExample:'nilai latitud + huruf arah, kemudian nilai longitud + huruf arah',
        pictureCue:'Bayangkan dua jalan yang bersilang di satu simpang.',
        pictureExample:'📍 Tempat dua garisan bersilang ialah lokasi yang tepat.',
        tellCue:'Terangkan peraturan ini dalam satu ayat.',
        tellExample:'"Saya menulis latitud dahulu, kemudian longitud, bersama huruf arahnya."'
      }
    ]
  },
  s_math_01:{
    shortTopic:'Adding Directed Numbers',
    cards:[
      {
        angle:'Number Line Jump',
        readCue:'Adding a positive number means moving right.',
        readExample:'−2 + 3 means start at −2 and move 3 steps right.',
        pictureCue:'Imagine a frog jumping along a number line.',
        pictureExample:'🐸 −2 → −1 → 0 → 1 (lands on +1)',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Start at the first number and jump right when adding a positive number."'
      },
      {
        angle:'Lift Basement Floors',
        readCue:'Treat negative numbers like basement floors below 0.',
        readExample:'B3 (−3) going up 5 floors → lands on Floor 2 (+2)',
        pictureCue:'Picture pressing the UP button inside a mall lift.',
        pictureExample:'🛗 B3 → B2 → B1 → Ground (0) → Floor 1 → Floor 2!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Moving up from a negative floor crosses zero and lands on a positive floor."'
      },
      {
        angle:'Temperature Rise',
        readCue:'Adding a positive number makes the temperature warmer.',
        readExample:'−5°C warms up by +2°C → −3°C (still below 0, but warmer)',
        pictureCue:'Picture red liquid rising inside a thermometer.',
        pictureExample:'🌡️ −5°C rises 2 steps to −3°C — closer to 0 means warmer!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Adding a positive number moves a negative value upward toward and past zero."'
      }
    ]
  },
  s_math_02:{
    shortTopic:'Factors, Multiples, HCF & LCM',
    cards:[
      {
        angle:'Factors Come in Pairs',
        readCue:'Start from 1 and look for pairs that multiply to the number.',
        readExample:'164: 1 × 164, 2 × 82, 4 × 41',
        pictureCue:'Picture dance partners finding each other.',
        pictureExample:'👫 Every factor has a partner. Stop when the partners start to repeat.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"I find factors in pairs, starting from 1."'
      },
      {
        angle:'Split Down to Primes',
        readCue:'Keep splitting until no number can be split again.',
        readExample:'164 → 2 × 82 → 2 × 2 × 41',
        pictureCue:'Picture a tree that grows downwards.',
        pictureExample:'🌳 Every branch ends when it reaches a prime number.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"I stop splitting when every number is prime."'
      },
      {
        angle:'Split or Wait?',
        readCue:'Ask what the story is about: sharing things out, or things that repeat.',
        readExample:'Two lamps blink at different speeds → waiting for a match → LCM',
        pictureCue:'Picture a pair of scissors and a clock.',
        pictureExample:'✂️ Cutting into equal parts = HCF. ⏰ Waiting for a match = LCM.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"I use the HCF to split things equally and the LCM to find the next match."'
      }
    ]
  },
  s_rbt_01:{
    shortTopic:'Invention vs Innovation',
    cards:[
      {
        angle:'Radio Evolution',
        readCue:'Invention = brand new first. Innovation = upgrading an old one.',
        readExample:'First radio = Invention · Adding a clock to a radio = Innovation',
        pictureCue:'Picture an old wooden radio next to a clock radio.',
        pictureExample:'📻 → ⏰📻 The radio already existed; adding a clock is innovation!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"An invention creates something brand new, while innovation improves an existing product."'
      },
      {
        angle:'Bicycle Upgrade',
        readCue:'Check if the base product already existed before.',
        readExample:'First bicycle = Invention · Adding a battery motor (e-bike) = Innovation',
        pictureCue:'Picture strapping an electric motor onto a normal bicycle.',
        pictureExample:'🚲 → ⚡🚲 Same bicycle base, upgraded with new power = innovation!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Upgrading something that already exists with a useful new feature is innovation."'
      },
      {
        angle:'Cleaning Tool',
        readCue:'Spot the difference between first-ever and improved.',
        readExample:'First broom = Invention · Robot vacuum = Innovation',
        pictureCue:'Picture a broom evolving into a self-driving floor cleaner.',
        pictureExample:'🧹 → 🤖 It solves the same job in a smarter, upgraded way.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Invention comes first; innovation makes an existing idea better or smarter."'
      }
    ]
  },
  s_sci_01:{
    shortTopic:'Fair Tests & Manipulated Variable',
    cards:[
      {
        angle:'Plant Sunlight Test',
        readCue:'The manipulated variable is the ONE thing you change on purpose.',
        readExample:'Put 3 identical plants in dark, shade, and bright sun → Light is changed.',
        pictureCue:'Picture 3 twin pots kept equal, except each gets different light.',
        pictureExample:'🪴 Same soil, same water — ONLY the sunlight changes. That is the manipulated variable!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"The manipulated variable is the one factor we purposely change to test its effect."'
      },
      {
        angle:'Toy Car Ramp',
        readCue:'Spot the single setting you adjust before each run.',
        readExample:'Test ramp height at 10 cm, 20 cm, 30 cm → Ramp height is changed.',
        pictureCue:'Picture stacking 1, 2, then 3 books under the same ramp.',
        pictureExample:'🚗 Same car, same floor — ONLY ramp height changes each try!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"In a fair test, we change only one factor on purpose so we know what caused the result."'
      },
      {
        angle:'Hot Tea Cup',
        readCue:'Look for the factor with different test values.',
        readExample:'Pour hot tea into paper, plastic, and metal cups → Cup material is changed.',
        pictureCue:'Picture 3 cups side by side holding the same hot tea.',
        pictureExample:'☕ Same tea amount, same starting heat — ONLY the cup material changes!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Whatever factor we deliberately vary across test runs is the manipulated variable."'
      }
    ]
  },
  s_sci_02:{
    shortTopic:'Cells & Levels of Organisation',
    cards:[
      {
        angle:'Each Part Has a Job',
        readCue:'Match each cell part to the job it does for the cell.',
        readExample:'Cytoplasm = the jelly where the cell’s activities take place.',
        pictureCue:'Picture a busy factory with one worker for each job.',
        pictureExample:'🏭 The cell is the factory, and every part inside is a worker.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Every cell part has its own job that keeps the cell alive."'
      },
      {
        angle:'Through the Microscope',
        readCue:'Multiply the power of the eyepiece by the power of the objective.',
        readExample:'×10 eyepiece and ×4 objective → looks 40 times bigger',
        pictureCue:'Picture two magnifying glasses, one behind the other.',
        pictureExample:'🔬 Two lenses work together, so their powers are multiplied.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Total magnification is the eyepiece power times the objective power."'
      },
      {
        angle:'One Cell or Many?',
        readCue:'Count the cells in the whole living thing, not in one part of it.',
        readExample:'Euglena = one cell. Mango tree = very many cells with different jobs.',
        pictureCue:'Picture a one-man band next to a full orchestra.',
        pictureExample:'🎻 One player does everything, or many players share the work.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"A unicellular organism is one complete cell, but a multicellular one has many cells that share the work."'
      }
    ]
  },
  s_sej_01:{
    shortTopic:'Konsep & Sumber Sejarah',
    cards:[
      {
        angle:'Origin of the Word',
        readCue:'History words often come from older root meanings.',
        readExample:'English "history" comes from Greek "historia" (inquiry / finding out).',
        pictureCue:'Picture a detective asking questions and checking clues.',
        pictureExample:'🔍 Historians investigate real clues to find out what truly happened!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"History is an investigation into real past events using trustworthy sources."'
      },
      {
        angle:'Primary Source',
        readCue:'A primary source comes straight from that time period.',
        readExample:'An old handwritten diary or stone carving = Primary source (Sumber primer)',
        pictureCue:'Picture holding an original letter from 100 years ago.',
        pictureExample:'📜 Written right when it happened — untouched first-hand proof!',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Primary sources are original records created directly during the historical event."'
      },
      {
        angle:'Time Units',
        readCue:'Group years into neat time blocks.',
        readExample:'10 years = 1 decade (dekad) · 100 years = 1 century (abad)',
        pictureCue:'Picture 10 candles = 1 decade, 100 candles = 1 century.',
        pictureExample:'📆 Grouping years into decades and centuries makes long timelines easy to read.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Historians group years into decades and centuries to organise the past clearly."'
      }
    ]
  },
  s_sej_02:{
    shortTopic:'Zaman Air Batu (The Ice Age)',
    cards:[
      {
        angle:'Cause and Effect Chain',
        readCue:'Read one step at a time and ask what it changes next.',
        readExample:'Colder world → more ice on land → less water in the oceans → more dry ground',
        pictureCue:'Picture a row of dominoes falling one by one.',
        pictureExample:'🧊 Each domino knocks over the next one, from temperature to the shape of the land.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"One change in temperature starts a chain that ends with a different map."'
      },
      {
        angle:'Land Bridge',
        readCue:'A land bridge is dry ground between two places that are apart today.',
        readExample:'Selat Bering: once dry ground between Siberia and Alaska (jambatan darat)',
        pictureCue:'Picture a path appearing when the tide goes out.',
        pictureExample:'🗺️ Places we now reach by boat could once be reached on foot.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"A land bridge let animals and early people travel between places that are apart today."'
      },
      {
        angle:'Adaptation',
        readCue:'Find the problem first, then how people solved it.',
        readExample:'Problem: freezing wind → Solution: live in a cave and make fire (adaptasi)',
        pictureCue:'Picture a family sitting around a fire inside a cave.',
        pictureExample:'🔥 The cave blocks the wind and the fire keeps everyone warm.',
        tellCue:'Explain the rule in one sentence.',
        tellExample:'"Adaptation means changing the way we live to suit the place we live in."'
      }
    ]
  }
}

export function getReviewedCard(lessonId:string,isStd4:boolean,count:number,fallbackTitle?:string):ReadingCard{
  const set=LESSON_EXAMPLES[lessonId]
  if(set && set.cards.length>0){
    const c=set.cards[count%set.cards.length]
    return {
      topic:set.shortTopic,
      angle:c.angle,
      read:{label:STEP_LABELS.read,cue:c.readCue,example:c.readExample},
      picture:{label:STEP_LABELS.picture,cue:c.pictureCue,example:c.pictureExample},
      tell:{label:STEP_LABELS.tell,cue:c.tellCue,example:c.tellExample},
      source:'guide'
    }
  }
  const cleanTopic=(fallbackTitle||'This Topic').replace(/^.*:\s*/,'').slice(0,36)
  return {
    topic:cleanTopic,
    angle:'Quick Guide',
    read:{label:STEP_LABELS.read,cue:'Read one short line at a time.',example:isStd4?'Spot the 1 main rule before clicking next.':'Spot the 1 key rule before moving to the quiz.'},
    picture:{label:STEP_LABELS.picture,cue:'Imagine a quick picture.',example:isStd4?'Picture a simple everyday scene showing how it works.':'Picture a real-life example showing why the rule works.'},
    tell:{label:STEP_LABELS.tell,cue:'Say it in one simple sentence.',example:'Explain the main rule in your own short words with the book closed.'},
    source:'guide'
  }
}

export function getSampleTellSentences(lessonId:string):string[]{
  const set=LESSON_EXAMPLES[lessonId]
  if(!set) return []
  return set.cards.map(c=>c.tellExample)
}
