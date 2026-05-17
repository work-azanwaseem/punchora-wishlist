/**
 * Validates that a shop domain matches the required *.myshopify.com format.
 * Prevents SSRF attacks and ensures only legitimate Shopify stores are accepted.
 */
export function isValidShopDomain(shop: string): boolean {
  return /^[a-zA-Z0-9][a-zA-Z0-9\-]*\.myshopify\.com$/.test(shop)
}
