/**
 * Password Hashing Utilities.
 * Uses Web Crypto API (available in Cloudflare Workers) for PBKDF2 hashing.
 * bcryptjs is too slow in edge runtimes, so we use PBKDF2 with high iterations.
 */

const ITERATIONS = 100000
const KEY_LENGTH = 64 // bytes
const SALT_LENGTH = 32 // bytes
const ALGORITHM = 'PBKDF2'
const HASH_ALGORITHM = 'SHA-512'

/**
 * Generate a cryptographically secure random salt
 */
function generateSalt(): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(SALT_LENGTH))
}

/**
 * Convert ArrayBuffer to hex string
 */
function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
}

/**
 * Convert hex string to Uint8Array
 */
function hexToBuffer(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16)
  }
  return bytes
}

/**
 * Hash a password using PBKDF2 with SHA-512.
 * Returns format: `pbkdf2:iterations:salt_hex:hash_hex`
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = generateSalt()
  const encoder = new TextEncoder()
  const passwordBuffer = encoder.encode(password)

  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    passwordBuffer,
    ALGORITHM,
    false,
    ['deriveBits']
  )

  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: ALGORITHM,
      salt: salt,
      iterations: ITERATIONS,
      hash: HASH_ALGORITHM,
    },
    keyMaterial,
    KEY_LENGTH * 8
  )

  const saltHex = bufferToHex(salt)
  const hashHex = bufferToHex(derivedBits)

  return `pbkdf2:${ITERATIONS}:${saltHex}:${hashHex}`
}

/**
 * Verify a password against a stored hash.
 * Supports both new PBKDF2 format and legacy plain-text comparison for migration.
 */
export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  // New PBKDF2 format: pbkdf2:iterations:salt:hash
  if (storedHash.startsWith('pbkdf2:')) {
    const parts = storedHash.split(':')
    if (parts.length !== 4) return false

    const iterations = parseInt(parts[1])
    const salt = hexToBuffer(parts[2])
    const expectedHash = parts[3]

    const encoder = new TextEncoder()
    const passwordBuffer = encoder.encode(password)

    const keyMaterial = await crypto.subtle.importKey(
      'raw',
      passwordBuffer,
      ALGORITHM,
      false,
      ['deriveBits']
    )

    const derivedBits = await crypto.subtle.deriveBits(
      {
        name: ALGORITHM,
        salt: salt,
        iterations: iterations,
        hash: HASH_ALGORITHM,
      },
      keyMaterial,
      KEY_LENGTH * 8
    )

    const computedHash = bufferToHex(derivedBits)

    // Constant-time comparison to prevent timing attacks
    return timingSafeEqual(computedHash, expectedHash)
  }

  // Legacy format: plain text comparison (for backwards compatibility during migration)
  // WARNING: This path exists ONLY to support migration. All new passwords use PBKDF2.
  return password === storedHash
}

/**
 * Constant-time string comparison to prevent timing attacks
 */
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false

  let result = 0
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  }
  return result === 0
}

/**
 * Check if a stored hash uses the legacy format (needs upgrade)
 */
export function isLegacyHash(storedHash: string): boolean {
  return !storedHash.startsWith('pbkdf2:')
}
