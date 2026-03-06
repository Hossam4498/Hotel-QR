/**
 * HTML Sanitizer for XSS prevention.
 * Strips dangerous HTML tags and attributes from user input.
 * Safe for use in Cloudflare Workers (no DOM dependencies).
 */

// Tags that are NEVER allowed
const DANGEROUS_TAGS = [
  'script', 'iframe', 'object', 'embed', 'form', 'input', 'textarea',
  'button', 'select', 'option', 'link', 'style', 'base', 'meta',
  'applet', 'frame', 'frameset', 'layer', 'ilayer', 'bgsound',
  'title', 'video', 'audio', 'source', 'svg', 'math',
]

// Attributes that are NEVER allowed
const DANGEROUS_ATTRIBUTES = [
  'onclick', 'ondblclick', 'onmousedown', 'onmouseup', 'onmouseover',
  'onmousemove', 'onmouseout', 'onkeypress', 'onkeydown', 'onkeyup',
  'onload', 'onerror', 'onunload', 'onabort', 'onblur', 'onchange',
  'onfocus', 'onreset', 'onselect', 'onsubmit', 'onresize', 'onscroll',
  'onfocusin', 'onfocusout', 'oninput', 'oninvalid', 'onsearch',
  'ontoggle', 'onwheel', 'oncontextmenu', 'ondrag', 'ondragend',
  'ondragenter', 'ondragleave', 'ondragover', 'ondragstart', 'ondrop',
  'formaction', 'xlink:href', 'data-bind',
]

/**
 * Strip all HTML tags from a string (most aggressive)
 */
export function stripHtml(input: string): string {
  return input
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .trim()
}

/**
 * Escape HTML special characters for safe display
 */
export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;')
}

/**
 * Sanitize HTML - remove dangerous tags and attributes but allow safe formatting
 */
export function sanitizeHtml(input: string): string {
  let result = input

  // Remove dangerous tags and their content
  for (const tag of DANGEROUS_TAGS) {
    const regex = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi')
    result = result.replace(regex, '')
    // Also remove self-closing dangerous tags
    const selfClosingRegex = new RegExp(`<${tag}[^>]*\\/?>`, 'gi')
    result = result.replace(selfClosingRegex, '')
  }

  // Remove dangerous attributes from remaining tags
  for (const attr of DANGEROUS_ATTRIBUTES) {
    const attrRegex = new RegExp(`\\s${attr}\\s*=\\s*(?:"[^"]*"|'[^']*'|[^\\s>]*)`, 'gi')
    result = result.replace(attrRegex, '')
  }

  // Remove javascript: protocol
  result = result.replace(/javascript\s*:/gi, '')
  // Remove data: protocol in href/src
  result = result.replace(/(?:href|src)\s*=\s*(?:"|')?\s*data\s*:/gi, 'data-removed="')
  // Remove vbscript: protocol
  result = result.replace(/vbscript\s*:/gi, '')

  return result.trim()
}

/**
 * Sanitize a plain text string (remove all HTML, trim, limit length)
 */
export function sanitizeText(input: string, maxLength: number = 10000): string {
  if (typeof input !== 'string') return ''
  return stripHtml(input).substring(0, maxLength).trim()
}

/**
 * Sanitize an email address
 */
export function sanitizeEmail(input: string): string {
  if (typeof input !== 'string') return ''
  return input.toLowerCase().trim().substring(0, 254)
}

/**
 * Sanitize a slug (URL-safe string)
 */
export function sanitizeSlug(input: string): string {
  if (typeof input !== 'string') return ''
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100)
}
