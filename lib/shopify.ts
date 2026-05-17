const SHOPIFY_API_VERSION = '2025-10'

export interface GraphQLResponse<T = unknown> {
  data?: T
  errors?: Array<{
    message: string
    locations?: unknown
    path?: unknown
  }>
}

/**
 * Makes an authenticated request to the Shopify Admin GraphQL API.
 *
 * @param shop        - The shop domain (e.g. "my-store.myshopify.com")
 * @param accessToken - The permanent access token stored after OAuth
 * @param query       - The GraphQL query or mutation string
 * @param variables   - Optional variables for the GraphQL operation
 * @returns           - Typed GraphQL response with data and/or errors
 */
export async function shopifyGraphql<T = unknown>(
  shop: string,
  accessToken: string,
  query: string,
  variables?: Record<string, unknown>
): Promise<GraphQLResponse<T>> {
  const url = `https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': accessToken,
    },
    body: JSON.stringify({ query, variables }),
  })

  if (!response.ok) {
    throw new Error(
      `Shopify GraphQL request failed: ${response.status} ${response.statusText}`
    )
  }

  return response.json() as Promise<GraphQLResponse<T>>
}
