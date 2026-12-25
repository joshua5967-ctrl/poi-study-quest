// Words and facts a lesson TEACHES on its library page or reading cards, so the page has to say them.
// The give-away test lets these through, but still fails when a line also copies the question's own example.
// Every entry needs a reason. "pa1#2:sentence" lets one kind of match through for one question only (here pa1, retry 2).
const t=(reason,...words)=>Object.fromEntries(words.map(w=>[w,reason]))
export const TAUGHT={
  j_eng_01:{...t('nationality words: the table on the page is what the lesson teaches','Malaysian','Japanese','Brazilian','British','Mexican'),
    ...t('frequency words: the scale on the page is what the lesson teaches','always','usually','sometimes','never'),
    ...t('the unit title and the main question the lesson teaches','Where are you from?')},
  j_math_01:t('coincidence: the tip shows how to start, and the 3 in 3/4 is not the answer','q9_stretch#0:numbers'),
  j_rbt_01:{...t('safety rule the lesson teaches','Covered shoes','An apron'),...t('everyday tool name, used in a sentence about tidying up','Scissors'),
    ...t('the design steps the lesson teaches','Identify problem → Sketch design → Gather materials → Build and test')},
  j_sci_01:{...t('names of the science skills the lesson teaches','Predicting','Classifying','Inferring','Observing','Measuring','classify'),
    ...t('other forms of the same skill names, also accepted when typed','predict','inference','observe','observation','measure'),
    ...t('the five senses the lesson teaches','Touch','Taste','Ears'),...t('other forms of the same sense names, also accepted when typed','hear','touching')},
  j_sci_02:t('the definition the lesson teaches','pa1#0:reworded','pa1#2:reworded','pb1#0:reworded','pb1#1:reworded','pb1#2:reworded'),
  j_sej_01:{...t('names of the source types and methods the lesson teaches','sumber primer','sumber sekunder','Kaedah lisan'),
    ...t('lengths of time the lesson teaches','10 tahun','100 tahun','1000 tahun'),
    ...t('the list of primary sources the lesson teaches','pa3#1:sentence')},
  j_zh_01:t('vocabulary the lesson teaches','学校','课室','教室','图书馆','食堂','书包','老师','朋友','同学'),
  j_sci_03:t('names of the kinds of variable the lesson teaches; each question names a new test','constant','responding','manipulated','constant variable','responding variable','manipulated variable'),
  j_eng_03:t('counting words the lesson teaches; the question asks for a count in a new timetable','once','twice','twice a week'),
  s_ask_01:{...t('names of the thinking skills the lesson teaches','Decomposition','Generalisation','Pattern recognition','Abstraction','Algorithm'),
    ...t('fact the lesson teaches','8 bits')},
  s_bm_01:{...t('the kata sendi the lesson teaches','di','ke','pada','dari','daripada','kepada'),
    ...t('names of the moral values the lesson teaches','Kesyukuran','Menghargai jasa','Kesyukuran dan menghargai jasa'),
    ...t('"tempat" and "arah" are the rule itself, not the question\'s example','wu2#1:sentence','q6_prac#2:sentence'),
    ...t('coincidence: the summary of the poem says "berterima kasih kepada hujan", the question is about a guard','pb3#1:reworded')},
  s_eng_01:{...t('joining words the lesson teaches','because','although','so'),...t('quantity words the lesson teaches','many','much'),
    ...t('the meaning of "although", which the lesson teaches','wu3#1:sentence'),...t('very common word; the test still fails if the line copies the question','is')},
  s_geo_01:{...t('compass directions the lesson teaches','Utara','Selatan','Timur','Barat','Timur Laut','Tenggara','Barat Daya','Barat Laut'),
    ...t('names of positions and lines the lesson teaches','kedudukan relatif','kedudukan mutlak','Garisan Khatulistiwa','Garisan Meridian Pangkal (GMP)','Garisan Tarikh Antarabangsa (GTA)'),
    ...t('the table of directions and bearings the lesson teaches','q1_diag#0:sentence','q1_diag#1:sentence','pb3#1:numbers','q9_ret#2:sentence','qz4#2:sentence','pa2#2:sentence','q2_prac#1:sentence'),
    ...t('NOT FIXED: the Quick Rule hints strongly at the answer. Found in Round 24, waiting for a decision','q4_prac#0:reworded')},
  s_geo_02:t('the rule the lesson teaches','pa1#0:reworded','ch3#1:reworded'),
  s_math_01:t('coincidence: the same digits appear while an equation is solved','q1_diag#0:numbers','pa1#0:numbers','q3_trans#0:answer'),
  s_rbt_01:{...t('the two terms the lesson compares','invention','innovation'),
    ...t('names of design elements and principles the lesson teaches','Line','Shape','Form','Texture','Size','Colour','Space','Balance','Repetition','Contrast','Unity','simplicity','ergonomics','Line, shape, texture, colour','Balance, contrast, repetition, unity','Subtraction (Pembuangan)'),
    ...t('the definition of innovation the lesson teaches','pb4#0:reworded')},
  s_sci_01:{...t('SI units the lesson teaches','kilogram','kg','metre','m','second','s','kelvin','K'),...t('name of a measuring tool, used in a sentence about repeating a test','Stopwatch'),
    ...t('the definition the lesson teaches','It is the control setup used for comparison.','The control setup for comparison.','The control group for comparison.')},
  s_sej_01:{...t('facts about the word sejarah the lesson teaches','penyelidikan','Herodotus','q1_diag#2:sentence'),...t('names of methods, sources and time units the lesson teaches','Kaedah bertulis','abad','sumber sekunder'),
    ...t('the reasons the lesson teaches','Perbezaan pemilihan sumber, sudut pandangan dan tujuan penulisan')},
  s_sej_02:t('the main idea the tutor card teaches','pa1#0:reworded','pa1#1:reworded','pb1#0:reworded')
}
// Words that another lesson of the same subject and year may show, on its library page or reading cards.
// They are kept apart from TAUGHT, so the lesson's own page is still checked for them.
export const TAUGHT_ELSEWHERE={
  j_zh_02:{...t('chapter 1 school words; the warm-up asks for them again','学校','食堂'),
    ...t('coincidence: a pinyin note, or one character inside another word, not a direction','ch2#1:answer','ch2#2:answer')},
  j_sci_02:t('the senses chapter 1 teaches; the warm-up asks for them again','ears','eyes'),
  j_sci_03:{...t('a skill name chapter 1 teaches; the question asks which skill a new sentence uses','Predicting'),
    ...t('coincidence: chapter 2 uses it for a reaction to a stimulus, not for a kind of variable','response')},
  j_eng_01:t('grammar word: the question helper in chapter 2, not the action in this question','does'),
  j_eng_02:t('coincidence: a textbook page number','pa4#2:answer'),
  j_bm_01:t('common word in a sentence about objects; the line does not say that a ball is round','bola'),
  s_bm_02:t('very common word inside explanations; the line does not say what it is for','atau'),
  s_geo_02:t('compass directions chapter 1 teaches; the questions ask where a place is','pa3#0:answer','pa3#1:answer','pa3#2:answer','pb3#0:answer','pb3#1:answer','pb3#2:answer'),
  s_zh_02:{...t('chapter 1 self-introduction words; the warm-up asks for them again','爱好','今年'),
    ...t('coincidence: the 6 in Saturday, the question counts people','pa5#2:answer')},
  s_sej_02:{...t('method name chapter 1 teaches; the warm-up asks for it again','arkeologi'),
    ...t('coincidence: the numbers of the years go up, the question is about the sea level','qz2#0:answer','qz2#1:answer','qz2#2:answer')}
}
