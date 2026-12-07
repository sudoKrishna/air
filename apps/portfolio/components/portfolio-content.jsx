import parse from 'html-react-parser'
import Script from 'next/script'

export default function PortfolioContent({ html }) {
  const uimarkOrigin = process.env.NODE_ENV === 'development' &&
    (process.env.NEXT_PUBLIC_UIMARK_ORIGIN ?? 'http://127.0.0.1:4310')

  return (
    <>
      {parse(html)}
      <Script src="/portfolio-runtime.js" strategy="afterInteractive" />
      {uimarkOrigin ? (
        <Script src={new URL('/connect.js', uimarkOrigin).href} type="module" strategy="afterInteractive" />
      ) : (
        <Script src="/playground-picker.js" data-uimark-demo="" strategy="afterInteractive" />
      )}
    </>
  )
}
