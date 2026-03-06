/**
 * Sanitizer Tests
 * Tests HTML stripping, escaping, sanitization, and input cleaning.
 */

import { describe, it, expect } from 'vitest'
import { stripHtml, escapeHtml, sanitizeHtml, sanitizeText, sanitizeEmail, sanitizeSlug } from '../lib/sanitize'

describe('HTML Sanitizer', () => {
  describe('stripHtml', () => {
    it('should remove all HTML tags', () => {
      expect(stripHtml('<p>Hello</p>')).toBe('Hello')
      expect(stripHtml('<div><span>text</span></div>')).toBe('text')
    })

    it('should handle nested tags', () => {
      expect(stripHtml('<div><p><b>Bold</b></p></div>')).toBe('Bold')
    })

    it('should handle self-closing tags', () => {
      expect(stripHtml('Hello<br/>World')).toBe('HelloWorld')
    })

    it('should return empty string for only tags', () => {
      expect(stripHtml('<div></div>')).toBe('')
    })

    it('should handle empty string', () => {
      expect(stripHtml('')).toBe('')
    })

    it('should handle text with no HTML', () => {
      expect(stripHtml('Hello World')).toBe('Hello World')
    })
  })

  describe('escapeHtml', () => {
    it('should escape angle brackets', () => {
      expect(escapeHtml('<script>alert("xss")</script>')).toContain('&lt;')
      expect(escapeHtml('<script>alert("xss")</script>')).toContain('&gt;')
    })

    it('should escape quotes', () => {
      expect(escapeHtml('"quoted"')).toContain('&quot;')
      expect(escapeHtml("'single'")).toContain('&#x27;')
    })

    it('should escape ampersands', () => {
      expect(escapeHtml('a & b')).toContain('&amp;')
    })

    it('should escape slashes', () => {
      expect(escapeHtml('a/b')).toContain('&#x2F;')
    })

    it('should handle empty string', () => {
      expect(escapeHtml('')).toBe('')
    })
  })

  describe('sanitizeHtml', () => {
    it('should remove script tags and content', () => {
      const result = sanitizeHtml('<p>Hello</p><script>alert("xss")</script>')
      expect(result).not.toContain('script')
      expect(result).not.toContain('alert')
      expect(result).toContain('Hello')
    })

    it('should remove iframe tags', () => {
      const result = sanitizeHtml('<iframe src="http://evil.com"></iframe>')
      expect(result).not.toContain('iframe')
    })

    it('should remove onclick attributes', () => {
      const result = sanitizeHtml('<div onclick="alert(1)">Click</div>')
      expect(result).not.toContain('onclick')
      expect(result).toContain('Click')
    })

    it('should remove javascript: protocol', () => {
      const result = sanitizeHtml('<a href="javascript:alert(1)">Click</a>')
      expect(result).not.toContain('javascript:')
    })

    it('should remove multiple dangerous elements', () => {
      const input = '<p>Safe</p><script>bad</script><iframe></iframe><div onerror="x">ok</div>'
      const result = sanitizeHtml(input)
      expect(result).toContain('Safe')
      expect(result).not.toContain('script')
      expect(result).not.toContain('iframe')
      expect(result).not.toContain('onerror')
    })

    it('should preserve safe HTML tags', () => {
      const result = sanitizeHtml('<p><b>Bold</b> and <i>italic</i></p>')
      expect(result).toContain('<p>')
      expect(result).toContain('<b>')
      expect(result).toContain('<i>')
    })

    it('should remove data: protocol in src', () => {
      const result = sanitizeHtml('<img src="data:text/html,<script>alert(1)</script>">')
      expect(result).not.toContain('data:text')
    })

    it('should remove vbscript: protocol', () => {
      const result = sanitizeHtml('<a href="vbscript:msgbox">test</a>')
      expect(result).not.toContain('vbscript:')
    })
  })

  describe('sanitizeText', () => {
    it('should strip HTML and trim', () => {
      expect(sanitizeText('  <p>Hello</p>  ')).toBe('Hello')
    })

    it('should truncate to max length', () => {
      const long = 'a'.repeat(200)
      expect(sanitizeText(long, 100).length).toBe(100)
    })

    it('should handle non-string input', () => {
      expect(sanitizeText(123 as any)).toBe('')
      expect(sanitizeText(null as any)).toBe('')
      expect(sanitizeText(undefined as any)).toBe('')
    })

    it('should return clean text', () => {
      expect(sanitizeText('Hello World')).toBe('Hello World')
    })
  })

  describe('sanitizeEmail', () => {
    it('should lowercase and trim emails', () => {
      expect(sanitizeEmail('  USER@Example.COM  ')).toBe('user@example.com')
    })

    it('should truncate to 254 chars', () => {
      const longEmail = 'a'.repeat(300) + '@test.com'
      expect(sanitizeEmail(longEmail).length).toBeLessThanOrEqual(254)
    })

    it('should handle non-string input', () => {
      expect(sanitizeEmail(123 as any)).toBe('')
    })
  })

  describe('sanitizeSlug', () => {
    it('should create URL-safe slugs', () => {
      expect(sanitizeSlug('Hello World')).toBe('hello-world')
    })

    it('should remove special characters', () => {
      // sanitizeSlug strips trailing dashes, so @ and ! become - then get trimmed
      expect(sanitizeSlug('Hello@World!')).toBe('hello-world')
    })

    it('should collapse multiple dashes', () => {
      expect(sanitizeSlug('hello---world')).toBe('hello-world')
    })

    it('should trim leading/trailing dashes', () => {
      expect(sanitizeSlug('-hello-world-')).toBe('hello-world')
    })

    it('should truncate to 100 chars', () => {
      const long = 'a'.repeat(200)
      expect(sanitizeSlug(long).length).toBeLessThanOrEqual(100)
    })

    it('should handle non-string input', () => {
      expect(sanitizeSlug(null as any)).toBe('')
    })
  })
})
