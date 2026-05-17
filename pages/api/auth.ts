import type { NextApiRequest, NextApiResponse } from 'next'
import { isValidShopDomain } from '../../lib/validators'

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const shop = req.query.shop as string

  if (!shop || !isValidShopDomain(shop)) {
    return res.status(400).json({ error: 'Invalid or missing shop parameter' })
  }

  const apiKey = process.env.SHOPIFY_API_KEY
  const scopes = process.env.SCOPES
  const host = process.env.HOST

  if (!apiKey || !scopes || !host) {
    console.error('Missing required environment variables: SHOPIFY_API_KEY, SCOPES, or HOST')
    return res.status(500).json({ error: 'Server misconfiguration' })
  }

  const redirectUri = `${host}/api/auth/callback`

  // Generate a random state value for CSRF protection.
  // In a production multi-tenant app, store this in a short-lived session or signed cookie
  // and verify it in the callback before proceeding.
  const state = Math.random().toString(36).substring(2)

  const authUrl = new URL(`https://${shop}/admin/oauth/authorize`)
  authUrl.searchParams.set('client_id', apiKey)
  authUrl.searchParams.set('scope', scopes)
  authUrl.searchParams.set('redirect_uri', redirectUri)
  authUrl.searchParams.set('state', state)

  return res.redirect(authUrl.toString())
}
