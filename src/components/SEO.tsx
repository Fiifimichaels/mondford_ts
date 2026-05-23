import { Helmet } from 'react-helmet-async'

interface SEOProps {
  title: string
  description: string
  path?: string
}

const SITE = 'https://mondfordtransport.com'
const DEFAULT_DESC = 'Book intercity bus tickets, send parcels, hire coaches, or subscribe to employee transport across Ghana. Serving Accra, Kumasi, Takoradi, Tamale, Cape Coast and more.'

export default function SEO({ title, description = DEFAULT_DESC, path = '' }: SEOProps) {
  const fullTitle = title.includes('|') ? title : `${title} | Mondford Transport`
  const url = `${SITE}${path}`

  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="title" content={fullTitle} />
      <meta name="description" content={description} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={url} />
      <meta property="twitter:title" content={fullTitle} />
      <meta property="twitter:description" content={description} />
      <meta property="twitter:url" content={url} />
      <link rel="canonical" href={url} />
    </Helmet>
  )
}
