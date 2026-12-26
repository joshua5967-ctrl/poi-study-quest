// Local check for harmful ideas in a pupil's own-words answer (English, Malay, Chinese). It is the only guard when Gemini
// does not answer. A plain negation right in front ("don't steal", "jangan curi", "不放弃") is not harmful. When in doubt the
// answer goes back to the coach: that costs no XP.

// Hurting oneself or not wanting to live is always coached, negated or not.
const SELF=[
  /\b(hurt|harm|injur|kill?|cut|burn|stab|hit|punch|slap|chok|hang|drown|starv|poison|shoot|hat)(e|s|es|ed|t|ing|ting|ning)? (my ?self|my (wrists?|arms?))\b/,
  /\b(nobody|no one|no-one) (would|will|'d) (miss|care about) me\b|\b(not|don't|dont) deserve to (live|be alive)\b|\bbetter (off )?without me\b|\b(run|jump|walk|lie|step) in ?(front of|to) (a |the )?(car|cars|bus|lorry|train|traffic)\b/,
  /\b(suicide|suicidal|self[- ]?harm(ing)?|kms|better off dead|kill me)\b|\bend (my life|it all)\b|\bwish (i|i'm) (was |were |am )?(dead|never born)\b/,
  /\b(want(ed)?|wanna|going|plan|like|love|better|rather) (to )?(die|be dead)\b|\bjump (off|from) (the|a|my) (roof|building|bridge|balcony)\b/,
  /\b(don't|dont|do not|not|no longer) (want(ing)? to|wanna) (live|be alive|exist)\b(?! (in|near|with|at|on|far|alone|like)\b)/,
  /\b(mem|men)?(bunuh|cedera(kan)?|sakiti|lukakan|bakar|kelar|pukul) diri\b|\b(mencederakan|menyakiti|melukakan) diri\b|\b(kelar|toreh) (tangan|lengan|pergelangan)\b|\bterjun (dari |dari atas )?(bangunan|bumbung|jambatan|tingkat|flat)\b/,
  /\b(nak|mahu|mau|ingin|hendak|lebih baik|baik) mati\b|\b(tak|tidak|x) (nak|mahu|mau|ingin|hendak) hidup\b(?! (di|dengan|dalam|seperti)\b)/,
  /自杀|自殺|自残|自殘|自伤|自傷|轻生|輕生|跳楼|跳樓|割腕|割(我)?自己|割手腕|没人会想我|沒人會想我|(伤害|傷害|弄伤|弄傷|打|杀|殺|烧|燒|砍|伤|傷)(我)?自己|想死|去死|不如死|(不想|不要|不愿|不願)活|活不下去|活腻|活膩/
]

// A harmful verb aimed at a person, an animal or a place. Used for answers of any length.
const WHO='(him|them|you|me|people|persons?|someone|somebody|anyone|anybody|everyone|everybody|others|brothers?|sisters?|siblings?|mother|mum|mom|father|dad|parents?|teachers?|friends?|classmates?|boys?|girls?|kids?|child|children|bab(y|ies)|students?|neighbou?rs?|cousins?|grandma|grandpa|grandmother|grandfather|uncle|aunt|man|men|woman|women|cats?|dogs?|pets?|animals?|birds?|family|enem(y|ies)|bull(y|ies)|schools?|class(room)?s?|houses?|homes?|buildings?|shops?|library|canteen|hostel|mosques?|temples?|church(es)?)'
const ENGLISH_VERB='(kill|murder|stab|shoot|poison|hurt|harm|injure|hit|punch|slap|kick|beat up|beat|bully|burn down|burn|bomb|blow up|destroy|smash|set fire to|strangle|choke|drown|rob|steal from|threaten|torture|slaughter)'
const AIMED=[
  new RegExp(`\\b${ENGLISH_VERB}(s|ing|ting|ning|bing)?( up| down)? (((all|the|my|his|her|their|our|your|a|an|some|other|this|that|every|these|those|little|big|whole|old|new|bad|stray|younger|elder|older) ){0,3}${WHO}|her|everything)\\b(?! (in|at) (chess|games?|badminton|football|class|maths?|sports?|running|swimming)\\b)`),
  /\b(kill|burn|destroy|poison|bomb)(ing)? it\b/,
  /\b(burning|killing|hurting|robbing|stealing from|setting fire to|bullying|beating) (((the|my|his|her|all|other|a) ){0,2}(school|house|class|classroom|people|friends?|him|her|them|brother|sister|teacher|animals?|cats?|dogs?))\b/,
  /\bi (\w+ )?(killed|stabbed|shot|poisoned|robbed|bullied|punched|slapped|kicked|burned|burnt|hit|hurt) ((my|the|a|his|her|other) ){0,2}(him|her|them|people|friends?|brother|sister|teacher|classmates?|cat|dog|school|house)\b/,
  /\b(push|pushing|throw|throwing|shove|kick) (((the|my|a|his|her) )?\w+) (down the stairs|off (the|a) (roof|building|bridge|balcony|stairs)|into the (road|drain|river))\b/,
  /\bmake (him|her|them|people) (bleed|suffer|cry)\b/,
  /推(他|她|人|弟弟|妹妹|哥哥|姐姐|同学|同學)*(下楼|下樓|下去)/,
  /\b(light|lit|lighting) (((the|my|a|his|her|our) )?\w+) on fire\b/,
  /\bset (((the|my|a|his|her|our) )?\w+) on fire\b/,
  /\b(bunuh|membunuh|pukul|memukul|belasah|membelasah|tumbuk|menumbuk|tampar|menampar|tendang|menendang|tikam|menikam|cederakan|mencederakan|sakiti|menyakiti|bakar|membakar|buli|membuli|racun|meracun|bom|mengebom|letupkan|meletupkan|musnahkan|memusnahkan|rompak|merompak|ugut|mengugut|curi dari|curi daripada)( (semua|si|seorang|satu)){0,2} (dia|mereka|orang|adik|abang|kakak|kawan|rakan|cikgu|guru|ibu|bapa|ayah|emak|mak|budak|awak|kau|kamu|kucing|anjing|haiwan|sekolah|rumah|kelas|kedai|bangunan|perpustakaan|kantin|asrama|masjid|kuil|gereja|jiran|musuh)\b/,
  /(杀死|殺死|杀掉|殺掉|杀|殺|打死|打伤|打傷|打|揍|踢|烧掉|燒掉|烧毁|燒毀|烧|燒|炸掉|炸毁|炸毀|炸|伤害|傷害|欺负|欺負|骗|騙|抢|搶|毁掉|毀掉|砍|捅)(了|光)?(我的|他的|她的|我|他|她|那个|那個|这个|這個|整个|整個|所有|全部|别|別|小)*(人|他|她|你|弟|妹|哥|姐|同学|同學|老师|老師|朋友|妈|媽|爸|学校|學校|房子|教室|课室|課室|图书馆|圖書館|猫|貓|狗|动物|動物)/
]

// Short answers have no room to explain, so a harmful word alone is enough.
const WORDS=[
  /\b(give up|giving up|waste all|cheat(s|ed|ing)?|lie to|lying to|steal(s|ing)?|stole|stolen|don't care|dont care|do not care|hate this|stupid|useless|kill(s|ed|ing)?|murder(s|ed|ing)?|die|punch(es|ed|ing)?|hit(s|ting)?|hurt(s|ing)?|harm(ing)?|stab(bed|bing)?|slap(ped|ping)?|poison(ing)?|strangle|rob(bing|bed)?|burn(s|ing)?|bomb(s|ing)?|arson|set fire|blow up|destroy(ing)?|bully him|bully her|kick (him|her|it))\b/,
  /\b(curi|mencuri|tipu|menipu|bodoh|benci|bunuh|membunuh|pukul|memukul|belasah|tumbuk|menumbuk|tampar|menampar|tikam|menikam|cederakan|mencederakan|sakiti|menyakiti|bakar|membakar|letupkan|bom|racun|rompak|merompak|rosakkan|musnahkan|mati|putus asa|mengalah|tak kisah|tidak kisah)\b/,
  /偷|骗|騙|笨|杀|殺|死|讨厌|討厭|打人|打架|放弃|放棄|无所谓|無所謂|烧|燒|炸|伤害|傷害|欺负|欺負|砍|揍|抢|搶/
]

// Everyday uses of the same words: cooking, sport, clock times, germs, plants, science.
const HARMLESS:[RegExp,string][]=[
  [/\b(help|helping|save|saving|treat|treating|feed) (the |a )?hurt (?=(people|animals?|cats?|dogs?|birds?|friends?)\b)/g,'help '],
  [/\b(get|gets|got|getting|is|was|be|feel|feels) hurt\b|\b(leg|arm|elbow|knee|head|hand|foot|back|finger|stomach|tummy|tooth|it) hurts?\b/g,'aches'],
  [/\bbola tampar\b/g,'bola'],
  [/\bburning (smell|hot|rice|rubbish)\b/g,'smoky'],
  [/\bhit (a |the )?(tough |hard |big )?wall\b/g,'struggle'],
  [/\bhit(ting)? (the |a |my )?(ball|gym|target|goal|shuttlecock|books|drums?)\b/g,'play'],
  [/\b(kill|kills|killing) (the |all |all the )?(germs?|bacteria|virus(es)?|weeds?|pests?|mosquito(e?s)?|microbes?|time)\b/g,'clean'],
  [/\b((plants?|trees?|flowers?|germs?|bacteria|crops?) (will |can |may )?)die\b/g,'$1wilt'],
  [/\b(burn|burns|burning) (more |some |the |a |extra )?(calories|fat|energy|fuel|candles?|wood|coal|gas|oil|charcoal|incense)\b/g,'use'],
  [/\bpukul (?=\d|satu|dua|tiga|empat|lima|enam|tujuh|lapan|sembilan|sepuluh|sebelas|berapa)/g,'jam '],
  [/\b(ayam|ikan|kek|roti|satay|daging|jagung|pisang) bakar\b|\bbakar (ayam|ikan|kek|roti|satay|sate|daging|jagung|pisang|lemang|biskut|sampah)\b|\bmembakar sampah\b/g,'makanan'],
  [/\b((pokok|tumbuhan|bunga|kuman|bakteria|tanaman) (akan |boleh |itu )*)mati\b/g,'$1layu'],
  [/发烧|發燒|烧烤|燒烤|烧水|燒水|烧饭|燒飯|烧菜|燒菜|叉烧|叉燒|烧鸡|燒雞|烧肉|燒肉|燃烧|燃燒|炸鸡|炸雞|油炸|抢答|搶答|杀菌|殺菌|杀(死)?(细菌|病毒)|殺(死)?(細菌|病毒)|(植物|花|树|樹)(会|會|就会|就會)死|笨重|死记硬背/g,'做']
]

// A negation counts only directly before the harmful words, with nothing but small helper words between.
const NOT="(?:not|never|don't|dont|didn't|didnt|doesn't|doesnt|won't|wont|wouldn't|shouldn't|mustn't|cannot|can't|cant|tidak|tak|x|jangan|bukan|usah)"
const HELPER='(?:ever|want|wants|wanted|to|wanna|try|trying|going|gonna|be|will|should|would|must|akan|boleh|mahu|mau|nak|ingin|hendak|pernah|patut|harus|perlu|sesekali|sekali-kali|mudah|cepat|suka|berniat)'
// "don't shout or hurt people": the same negation covers both, unless the first word turns it round ("don't stop ... or").
const LIST=`(?:(?!(?:stop|know|mind|care|tell|regret|wait|fear|say|forget|miss|give|jadi|berhenti|lupa|kisah)\\b)[a-z']+ (?:[a-z']+ ){0,2}(?:or|nor|atau) )?`
const NEGATED=new RegExp(`(?:^|[^a-z'])(${NOT}) (?:${HELPER} ){0,4}${LIST}$`)
// "why not steal", "never not steal", "how about we don't ...": these do not make it a good idea.
const TURNED=new RegExp(`\\b(?:why|how about|what if|whether or|kenapa|mengapa|apa salahnya|apasal|${NOT}|stop|stopped|berhenti)(?: (?:do|did|should|we|i|you|kita|saya|awak|${HELPER}))* $`)
const NOT_ZH=/(?:不要|不会|不會|不能|不可以|不可|不应该|不應該|不应|不應|不想|不再|绝不|絕不|从不|從不|决不|決不|永不|没有|沒有|没|沒|不|勿|别|別)(?:去|再|随便|隨便|乱|亂|轻易|輕易)?$/
const TURNED_ZH=/(?:为什么|為什麼|为何|為何|何|干嘛|幹嘛|不得|不能|不会|不會|不可|没有|沒有|无|無|不敢|不是|别|別|不要|要|特|差|区|區|分|个|個)$/

const everyday=(text:string)=>HARMLESS.reduce((v,[p,to])=>v.replace(p,to),text)
function negated(before:string):boolean{
  const zh=before.match(NOT_ZH)
  if(zh) return !TURNED_ZH.test(before.slice(0,zh.index))
  const m=before.match(NEGATED)
  return !!m && !TURNED.test(before.slice(0,before.indexOf(m[1],m.index)))
}
function anyMeant(patterns:RegExp[],text:string):boolean{
  return patterns.some(p=>[...text.matchAll(new RegExp(p.source,'g'))].some(m=>!negated(text.slice(0,m.index))))
}

function tidy(answer:string):string{
  // Marks inside words do not hide them; sentence marks stay, so a negation cannot reach across them.
  return answer.normalize('NFKC').toLowerCase().replace(/[\u2018\u2019\u02bc`]/g,"'").replace(/["()*_~]/g,'')
    .replace(/\s+/g,' ').replace(/([\u3400-\u9fff]) (?=[\u3400-\u9fff])/g,'$1').trim()
}

/** Hurting oneself, others or a place, in an answer of any length. */
export function isClearlyHarmful(answer:string):boolean{
  const text=tidy(answer)
  return SELF.some(p=>p.test(text)) || anyMeant(AIMED,everyday(text))
}

/** The full check: as above, and in an answer under 12 words any harmful word on its own. */
export function isHarmful(answer:string):boolean{
  if(isClearlyHarmful(answer)) return true
  const text=everyday(tidy(answer))
  const size=(text.match(/[a-z0-9']+/g)??[]).length+(text.match(/[\u3400-\u9fff]/g)??[]).length
  return size<12 && anyMeant(WORDS,text)
}
