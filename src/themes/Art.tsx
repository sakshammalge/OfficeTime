import { useId, useMemo } from 'react'

// Draws SVG markup from our own art modules. Never pass it anything a person typed.
export function Art({ svg, label, className }: { svg: string; label?: string; className?: string }) {
  const prefix = `a${useId().replace(/[^a-z0-9]/gi, '')}-`
  const html = useMemo(() => svg.replace(/(\sid=")/g, `$1${prefix}`).replace(/url\(#/g, `url(#${prefix}`).replace(/(href=")#/g, `$1#${prefix}`), [svg, prefix])
  return <span className={className ? `art ${className}` : 'art'} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}
    dangerouslySetInnerHTML={{ __html: html }} />
}
