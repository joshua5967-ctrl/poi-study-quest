// Local pilot overlay for unpublished v1 drafts. Never edits the author's JSON.
const cues={
  j_math_01:[
    ['Count the equal pieces. Compare the shaded length with the whole bar.','Keep the part count on top. Divide both counts by the same factor.','Draw the same bar again with fewer equal pieces. Keep the shaded length unchanged.'],
    [null,'Find the factor linking the two bottom numbers. Use multiplication.','Scale the top number by the same factor as the bottom number.'],
    [null,'Rename both fractions using the same bottom number before comparing.'],
    [null,'Find a factor shared by the top and bottom numbers. Divide both.']
  ],
  j_zh_01:[
    ['先看字卡的笔画，再想一想：哪些字能组成表示地点的词语？','先分清人物和地点，再读一遍问题。','想一想，题目问的是物品还是地点？'],
    ['先想一想借书和看书的地方，再回忆每个字的写法。','数一数词语里有几个字，再检查有没有漏字。'],
    [null,'读一读空格前后的词，判断要填人物、物品还是地点。'],
    [null,'先想一想词语的读音，再检查每个字的部件。']
  ],
  j_sci_01:[
    [null,'Focus on what you can see right now. Leave out possible causes.','Look for what is happening now, without guessing the future.'],
    [null,'Separate the visible clue from its possible cause.','Look for a possible explanation of the clue.'],
    ['Look at the time words. Has the event happened yet?','Check whether the outcome was measured or is still in the future.'],
    [null,'Think of the skill you use when you put similar objects together.']
  ],
  s_bm_01:[
    ['Kenal pasti jenis maklumat selepas tempat kosong, sama ada masa atau tempat.','Tanya diri sama ada frasa itu menjawab soalan bila atau di mana.','Bezakan keterangan waktu daripada arah dan punca.'],
    ['Kenal pasti sama ada frasa menunjukkan arah, tempat, masa, orang atau perbandingan.','Perhatikan sama ada frasa itu menyatakan arah, tempat atau masa.'],
    ['Fikirkan perasaan penyajak terhadap alam dan pejuang tanah air.','Baca semula tajuk sajak dan fikirkan tujuan penyajak.'],
    ['Kenal pasti bahan asal barang itu sebelum memilih kata sendi nama.','Bezakan bahan asal daripada tempat asal.']
  ],
  s_math_01:[
    [null,'Mark the negative starting point. Count how many steps you need to reach zero first.'],
    [null,'Undo the constant term on both sides first.','After removing the constant, divide both sides by the coefficient of x.'],
    [null,'Mark the starting value. Move up for each rise and down for each fall.'],
    [null,'Rewrite the subtraction using the opposite of the second number.']
  ],
  s_sci_01:[
    [null,'Look for the factor deliberately set to different values before measuring.','Separate what stays constant from what changes between trials.'],
    [null,'What reading do you record after each change?'],
    [null,'List every difference between the two trials. Can you isolate one cause?'],
    [null,'Think about the quantity being measured and recall its base unit.']
  ]
}
export function demo(l,p){
  if(l.version!==1) throw Error('Review demo overlay for this version')
  for(const [i,b] of l.questions.entries()){
    const q=p.questions.find(x=>x.questionId===b.questionId)
    const [pre,...hints]=cues[l.lessonId][i]
    if(pre) b.preStep=pre
    if(l.lessonId==='s_sci_01' && i===0) b.prompt.text=b.prompt.text.replace('Joseph','A student')
    for(const [j,hint] of hints.entries()) q.rescueCards[j].hint=hint
    if(!q.rescueCards.some(c=>c.misconceptionId==='default')){
      q.rescueCards.push({misconceptionId:'default',match:[],hint:hints[0]??b.preStep})
      for(const v of q.retryVariants) v.misconceptions.push({misconceptionId:'default',match:[]})
    }
  }
}
