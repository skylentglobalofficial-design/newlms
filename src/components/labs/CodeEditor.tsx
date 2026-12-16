import { forwardRef, memo, useLayoutEffect, useRef, type ComponentPropsWithoutRef } from "react"

// Keep tokens as React text children. The submitted text and the native textarea
// (including its selection, keyboard shortcuts, and undo history) stay untouched.
const token = /(--[^\n]*|#[^\n]*|\/\*[\s\S]*?\*\/)|('(?:''|[^'\n])*'|"(?:\\.|[^"\\\n])*")|\b(select|from|as|where|by|group|order|having|limit|offset|with|union|all|distinct|left|inner|outer|right|full|join|on|in|case|when|then|else|end|and|or|not|is|null|true|false|asc|desc|import|def|return|for|if)\b|(\b[a-z_]\w*(?=\s*\())|(\b\d+(?:\.\d+)?\b)/gi

export const CodeText = memo(function CodeText({value}:{value:string}) {
  // Avoid thousands of DOM nodes when pasting a large dataset.
  if (value.length>24000) return <>{value}</>
  const parts = []
  let pos=0
  for (const match of value.matchAll(token)) {
    const i=match.index
    if (i>pos) parts.push(value.slice(pos,i))
    const kind=match[1]?"comment":match[2]?"string":match[3]?"keyword":match[4]?"fn":"number"
    parts.push(<span key={i} data-token={kind}>{match[0]}</span>)
    pos=i+match[0].length
  }
  return <>{parts}{value.slice(pos)}</>
})

type EditorProps = Omit<ComponentPropsWithoutRef<"textarea">,"value"> & {value:string}

export const CodeEditor = forwardRef<HTMLTextAreaElement,EditorProps>(
  function CodeEditor({value,rows=9,...props},ref) {
    const mirror=useRef<HTMLPreElement>(null)
    useLayoutEffect(()=>{
      const display=mirror.current!
      const input=display.previousElementSibling as HTMLTextAreaElement
      function sync(){
        display.scrollTop=input.scrollTop
        display.scrollLeft=input.scrollLeft
      }
      const observer=new ResizeObserver(()=>{
        display.style.width=input.clientWidth+"px"
        display.style.height=input.clientHeight+"px"
        sync()
      })
      observer.observe(input)
      input.addEventListener("scroll",sync)
      return ()=>{
        observer.disconnect()
        input.removeEventListener("scroll",sync)
      }
    },[])
    return <div className="skylab-editor">
      <textarea ref={ref} rows={rows} spellCheck={false} autoComplete="off" autoCapitalize="off" {...props} value={value}/>
      <pre className="skylab-syntax" ref={mirror} aria-hidden="true"><CodeText value={value}/>{"\n"}</pre>
    </div>
  }
)
