import type { GetServerSideProps, NextPage } from 'next'
import { prisma } from '../lib/db'
import { isValidShopDomain } from '../lib/validators'

const Home: NextPage = () => {
  return (
    <div style={{ fontFamily: 'sans-serif', padding: '2rem', maxWidth: '600px' }}>
      <h1>Shopify Wishlist App</h1>
      <p>Status: <strong>Running</strong></p>
    </div>
  )
}

export const getServerSideProps: GetServerSideProps = async (context) => {
  const { shop, host, hmac, timestamp } = context.query

  if (!shop || typeof shop !== 'string' || !isValidShopDomain(shop)) {
    return { props: {} }
  }

  // If hmac + timestamp are present, this is a fresh redirect from Shopify (install or reinstall).
  // Always run OAuth in this case so the access token is refreshed.
  const isShopifyRedirect = Boolean(hmac && timestamp)

  if (isShopifyRedirect) {
    return {
      redirect: {
        destination: `/api/auth?shop=${shop}`,
        permanent: false,
      },
    }
  }

  // Direct navigation (no Shopify params) — check if shop is installed
  const shopRecord = await prisma.shop.findUnique({ where: { shop } })

  if (!shopRecord) {
    return {
      redirect: {
        destination: `/api/auth?shop=${shop}`,
        permanent: false,
      },
    }
  }

  // Shop is installed — redirect back to their Shopify admin
  if (host && typeof host === 'string') {
    const decodedHost = Buffer.from(host, 'base64').toString('utf-8')
    return {
      redirect: {
        destination: `https://${decodedHost}`,
        permanent: false,
      },
    }
  }

  return {
    redirect: {
      destination: `https://${shop}/admin`,
      permanent: false,
    },
  }
}

export default Home
