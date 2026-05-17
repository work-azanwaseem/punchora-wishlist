import type { NextApiRequest, NextApiResponse } from 'next'
import { prisma } from '../../lib/db'
import { shopifyGraphql } from '../../lib/shopify'

interface WishlistBody {
  customerId: string
  wishlist: unknown[]
}

interface MetafieldsSetData {
  metafieldsSet: {
    metafields: Array<{
      id: string
      namespace: string
      key: string
      value: string
    }>
    userErrors: Array<{
      field: string[]
      message: string
    }>
  }
}

const METAFIELDS_SET_MUTATION = `
  mutation MetafieldsSet($metafields: [MetafieldsSetInput!]!) {
    metafieldsSet(metafields: $metafields) {
      metafields {
        id
        namespace
        key
        value
      }
      userErrors {
        field
        message
      }
    }
  }
`

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const origin = req.headers.origin;

  if (!origin) {
    return res.status(400).json({ error: 'Missing origin header' });
  }

  const originDomain = origin.replace(/^https?:\/\//, '');

  // Look up shop once: match by primary domain, falling back to direct myshopify domain
  let shopRecord;
  try {
    shopRecord =
      await prisma.shop.findFirst({ where: { domain: originDomain } }) ??
      await prisma.shop.findUnique({ where: { shop: originDomain } });
  } catch (err) {
    console.error('CORS check error:', err);
    return res.status(500).json({ error: 'Internal server error during CORS check' });
  }

  if (!shopRecord) {
    return res.status(403).json({ error: 'Origin not allowed' });
  }

  // Set CORS headers
  res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, x-shopify-shop-domain");

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }

  const { customerId, wishlist } = (req.body ?? {}) as Partial<WishlistBody>

  if (!customerId || typeof customerId !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid customerId' })
  }

  if (!Array.isArray(wishlist)) {
    return res.status(400).json({ error: 'wishlist must be an array' })
  }

  try {
    // Normalize customerId to Shopify GID format
    const ownerId = customerId.startsWith('gid://')
      ? customerId
      : `gid://shopify/Customer/${customerId}`

    // Call the Shopify Admin GraphQL API
    const result = await shopifyGraphql<MetafieldsSetData>(
      shopRecord.shop,
      shopRecord.accessToken,
      METAFIELDS_SET_MUTATION,
      {
        metafields: [
          {
            ownerId,
            namespace: 'app',
            key: 'wishlist',
            type: 'json',
            value: JSON.stringify(wishlist),
          },
        ],
      }
    )

    // Check for transport-level GraphQL errors
    if (result.errors?.length) {
      console.error('Shopify GraphQL errors:', result.errors)
      return res.status(502).json({
        error: 'Shopify API error',
        details: result.errors,
      })
    }

    // Check for business-logic userErrors returned by the mutation
    const userErrors = result.data?.metafieldsSet?.userErrors ?? []
    if (userErrors.length > 0) {
      return res.status(422).json({
        error: 'Metafield update failed',
        userErrors,
      })
    }

    return res.status(200).json({
      success: true,
      metafields: result.data?.metafieldsSet?.metafields,
    })
  } catch (err) {
    console.error('Wishlist endpoint error:', err)
    return res.status(500).json({ error: 'Internal server error' })
  }
}
