export const locale=document.documentElement.lang.split('-')[0]
export const international=['en','de','pl','zh'].includes(locale)
export const page=name=>international?locale+'-'+name:name
const copy=JSON.parse(document.querySelector('meta[name="hotel-labels"]')?.content||'{}')
export const tr=key=>copy[key]||key
export const booking='https://gostinicza-akademicheskaya.bookonline24.ru/'
