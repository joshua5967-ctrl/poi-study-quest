// Dependency-free evaluator for the Draft 7 vocabulary used by these two
// schemas only. Reject new keywords until their semantics are implemented.
export function compile(root) {
  const supported = new Set(('$schema title definitions $ref type const enum properties required additionalProperties items contains uniqueItems minItems maxItems minimum maximum minLength maxLength pattern oneOf allOf if then else').split(' '))
  function inspect(s) {
    for (const key of Object.keys(s)) if (!supported.has(key)) throw Error('Unsupported keyword '+key)
    for (const child of [...Object.values(s.definitions??{}), ...Object.values(s.properties??{}),
      ...(s.oneOf??[]), ...(s.allOf??[]), s.items,s.contains,s.if,s.then,s.else]) if(child) inspect(child)
  }
  inspect(root)
  function valid(s,x) {
    if(s.$ref) return valid(root.definitions[s.$ref.split('/').pop()],x)
    if(s.type && !(s.type==='integer'?Number.isInteger(x):s.type==='array'?Array.isArray(x):
        s.type==='object'?x!==null && typeof x==='object' && !Array.isArray(x):typeof x===s.type)) return false
    if('const' in s && JSON.stringify(x)!==JSON.stringify(s.const)) return false
    if(s.enum && !s.enum.includes(x)) return false
    if(s.oneOf && s.oneOf.filter(t=>valid(t,x)).length!==1) return false
    if(s.allOf && !s.allOf.every(t=>valid(t,x))) return false
    if(s.if && !valid((valid(s.if,x)?s.then:s.else)??{},x)) return false
    if(typeof x==='number' && (x<s.minimum || x>s.maximum)) return false
    if(typeof x==='string' && ([...x].length<s.minLength || [...x].length>s.maxLength ||
      (s.pattern && !new RegExp(s.pattern,'u').test(x)))) return false
    if(Array.isArray(x)) {
      if(x.length<s.minItems || x.length>s.maxItems) return false
      if(s.items && !x.every(y=>valid(s.items,y))) return false
      if(s.contains && !x.some(y=>valid(s.contains,y))) return false
      if(s.uniqueItems && new Set(x.map(y=>JSON.stringify(y, Object.keys(y??{}).sort()))).size!==x.length) return false
    } else if(x && typeof x==='object') {
      if(s.required?.some(k=>!Object.hasOwn(x,k))) return false
      for(const [k,v] of Object.entries(x)) {
        if(Object.hasOwn(s.properties??{},k)) {
          if(!valid(s.properties[k],v)) return false
        } else if(s.additionalProperties===false) return false
      }
    }
    return true
  }
  return x=>valid(root,x)
}
