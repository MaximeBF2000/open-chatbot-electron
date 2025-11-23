import * as cheerio from 'cheerio'
import TurndownService from 'turndown'

const turndownService = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-'
})

// Optional: tweak rules if you want cleaner output
turndownService.addRule('removeEmptyLinks', {
  filter: node => node.nodeName === 'A' && !node.textContent?.trim(),
  replacement: () => ''
})

export function processWebsiteContentForLLM(
  html: string,
  maxChars: number = 5000
) {
  const $ = cheerio.load(html)

  let contentRoot = $('body')

  if (!contentRoot) return 'No content found in the URL'

  contentRoot
    .find(
      `script, 
    noscript, 
    style, 
    img, 
    iframe, 
    video, 
    audio, 
    object, 
    embed,
    svg,
    form,
    nav,
    header,
    footer,
    aside
    `
    )
    .remove()

  removeComments(contentRoot)

  let contentHtml = contentRoot.html() || ''

  let markdown = turndownService.turndown(contentHtml)

  console.log({ markdown })

  // Normalize whitespace (helps small models)
  markdown = normalizeMarkdown(markdown)

  markdown = truncateAtSentenceBoundary(markdown, maxChars)

  if (!markdown.trim()) {
    markdown = 'Content extracted but could not be converted to markdown.'
  }

  return markdown
}

function removeComments(root: cheerio.Cheerio) {
  // Cheerio doesn't expose comments easily, so we regex on HTML string
  // but ONLY on the root html, not the whole document.
  let html = root.html() || ''
  html = html.replace(/<!--[\s\S]*?-->/g, '')
  root.html(html)
}

function normalizeMarkdown(markdown: string): string {
  // collapse 3+ blank lines into 2
  let text = markdown.replace(/\n{3,}/g, '\n\n')

  // trim spaces around lines
  text = text
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')

  return text.trim()
}

function truncateAtSentenceBoundary(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text

  const truncated = text.slice(0, maxChars)

  // Try to cut at the last sentence terminator before the limit
  const lastSentenceEnd = Math.max(
    truncated.lastIndexOf('. '),
    truncated.lastIndexOf('! '),
    truncated.lastIndexOf('? ')
  )

  if (lastSentenceEnd > maxChars * 0.6) {
    return truncated.slice(0, lastSentenceEnd + 1) + '\n\n[...]'
  }

  // Fallback to hard cut if no good sentence boundary
  return truncated + '\n\n[...]'
}
