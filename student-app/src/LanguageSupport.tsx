import {useEffect,useState} from 'react'
import type {GlossaryItem,PromptSupport} from './data'
import {ChinesePractice} from './ChinesePractice'
import type {ChinesePracticeStatus} from './ChinesePractice'

export function LanguageSupport({language,text,support,requirePractice,onPracticeStatus}:{
  language:string,text:string,support?:PromptSupport,
  requirePractice?:boolean,onPracticeStatus?:(status:ChinesePracticeStatus)=>void
}){
  const isLang=language==='zh' || language==='ms'
  const [showPinyin,setShowPinyin]=useState(language==='zh')
  const [showEn,setShowEn]=useState(false)
  const [picked,setPicked]=useState<GlossaryItem|null>(null)
  const canSpeak=typeof window!=='undefined' &&
    typeof window.speechSynthesis?.speak==='function' &&
    typeof window.speechSynthesis?.cancel==='function' &&
    typeof SpeechSynthesisUtterance==='function'

  useEffect(()=>{
    setShowPinyin(language==='zh')
    setShowEn(false)
    setPicked(null)
    return ()=>{if(canSpeak) window.speechSynthesis.cancel()}
  },[language,text,canSpeak])

  if(!isLang && !support) return null

  function speak(phrase:string){
    if(!canSpeak || !phrase.trim()) return
    window.speechSynthesis.cancel()
    const u=new SpeechSynthesisUtterance(phrase)
    u.lang=language==='zh'?'zh-CN':language==='ms'?'ms-MY':'en-US'
    u.rate=language==='zh'?0.86:0.94
    window.speechSynthesis.speak(u)
  }

  return <div className="lang-support">
    {support?.pinyin && showPinyin && <p className="pinyin-line" lang="zh-Latn">{support.pinyin}</p>}
    <div className="lang-bar" lang="en">
      {canSpeak && isLang && <button type="button" className="lang-btn"
        onClick={()=>speak(support?.audioText??text)}><span aria-hidden="true">🔊</span> {language==='zh'?'Listen (Mandarin)':'Listen (BM)'}</button>}
      {support?.pinyin && <button type="button" className="lang-btn" aria-expanded={showPinyin}
        onClick={()=>setShowPinyin(v=>!v)}>{showPinyin?'Hide Pinyin':'Show Pinyin'}</button>}
      {support?.englishGuide && <button type="button" className="lang-btn" aria-expanded={showEn}
        onClick={()=>setShowEn(v=>!v)}>{showEn?'Hide English help':'Need English help?'}</button>}
    </div>
    {support?.englishGuide && showEn && <p className="en-guide" lang="en" role="note"><strong>English guide:</strong> {support.englishGuide}</p>}
    {support?.glossary && support.glossary.length>0 && <div className="glossary-wrap">
      <span className="glossary-label" lang="en">Tap a word for English meaning:</span>
      <div className="glossary-row" role="group" aria-label="Word meanings">
        {support.glossary.map((g,idx)=>{
          const active=picked?.term===g.term
          return <button key={idx} type="button" className={'glossary-pill'+(active?' active':'')}
            aria-pressed={active} onClick={()=>{setPicked(active?null:g);if(!active && isLang) speak(g.term)}}>{g.term}</button>
        })}
      </div>
      <div className={picked?'glossary-card':'sr-only'} role="status" lang="en">
        {picked && <><strong lang={language}>{picked.term}</strong>{picked.pinyin?` (${picked.pinyin})`:''} = {picked.en}</>}
      </div>
    </div>}
    {language==='zh' && <ChinesePractice promptText={text} audioText={support?.audioText??text} onSpeak={speak} required={requirePractice} onReadyChange={onPracticeStatus}/>}
  </div>
}
