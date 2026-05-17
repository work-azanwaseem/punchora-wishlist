import type { NextApiRequest, NextApiResponse } from 'next'
import crypto from 'crypto'
import { prisma } from '../../../lib/db'
import { shopifyGraphql } from '../../../lib/shopify'
import { isValidShopDomain } from '../../../lib/validators'

/**
 * Validates the HMAC signature that Shopify appends to the OAuth callback URL.
 * Follows the exact algorithm described in the Shopify OAuth docs:
 * https://shopify.dev/docs/apps/auth/oauth/authorization-code-grant#verify-a-request
 */
function validateHmac(query: Record<string, string | string[] | undefined>): boolean {
  const { hmac, ...rest } = query

  if (!hmac || typeof hmac !== 'string') return false

  // Build the message: sort remaining params alphabetically, join as key=value pairs
  const message = Object.keys(rest)
    .sort()
    .map((key) => {
      const val = rest[key]
      return `${key}=${Array.isArray(val) ? val.join(',') : (val ?? '')}`
    })
    .join('&')

  const secret = process.env.SHOPIFY_API_SECRET!
  const digest = crypto.createHmac('sha256', secret).update(message).digest('hex')

  // Use timing-safe comparison to prevent timing attacks
  try {
    return crypto.timingSafeEqual(Buffer.from(digest), Buffer.from(hmac))
  } catch {
    // Buffers of different lengths throw — means HMAC is invalid
    return false
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { shop, code, hmac } = req.query

  // 1. Validate shop domain format
  if (!shop || typeof shop !== 'string' || !isValidShopDomain(shop)) {
    return res.status(400).json({ error: 'Invalid shop parameter' })
  }

  // 2. Validate HMAC signature (proves this request came from Shopify)
  if (!hmac || !validateHmac(req.query as Record<string, string | string[] | undefined>)) {
    return res.status(401).json({ error: 'Invalid HMAC signature' })
  }

  // 3. Ensure authorization code is present
  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'Missing authorization code' })
  }

  try {
    // 4. Exchange the authorization code for a permanent access token
    const tokenResponse = await fetch(`https://${shop}/admin/oauth/access_token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: process.env.SHOPIFY_API_KEY,
        client_secret: process.env.SHOPIFY_API_SECRET,
        code,
      }),
    })

    if (!tokenResponse.ok) {
      throw new Error(`Token exchange failed with status ${tokenResponse.status}`)
    }

    const { access_token } = (await tokenResponse.json()) as { access_token: string }

    if (!access_token) {
      throw new Error('No access_token in Shopify response')
    }

    // 5. Fetch the shop's primary domain
    const shopInfoResult = await shopifyGraphql<{
      shop: { primaryDomain: { host: string } }
    }>(shop, access_token, `{ shop { primaryDomain { host } } }`)

    const primaryDomainHost = shopInfoResult.data?.shop?.primaryDomain?.host ?? null

    // 6. Upsert the shop record (handles both installs and reinstalls)
    await prisma.shop.upsert({
      where: { shop },
      update: { accessToken: access_token, domain: primaryDomainHost },
      create: { shop, accessToken: access_token, domain: primaryDomainHost },
    })

    // 6. Redirect back to the Shopify admin
    const host = req.query.host as string | undefined
    if (host) {
      const decodedHost = Buffer.from(host, 'base64').toString('utf-8')
      return res.redirect(`https://${decodedHost}`)
    }
    return res.redirect(`https://${shop}/admin`)
  } catch (err) {
    console.error('OAuth callback error:', err)
    return res.status(500).json({ error: 'Internal server error during OAuth callback' })
  }
}
