// JSON.parse validates syntax first. Track decoded object keys before accepting its result.
export function parseUnique(text:string) {
  const result = JSON.parse(text)
  const stack:Set<string>[] = []
  for (const [token] of text.matchAll(/"(?:\\.|[^"\\])*"\s*:?|[{}]/g)) {
    if (token === '{') stack.push(new Set())
    else if (token === '}') stack.pop()
    else if (token.endsWith(':')) {
      const key = JSON.parse(token.slice(0,-1))
      const keys = stack[stack.length-1]
      if (keys.has(key)) throw Error('Duplicate JSON key')
      keys.add(key)
    }
  }
  return result
}
export const norm = (value:string) => value.normalize('NFC').trim()
