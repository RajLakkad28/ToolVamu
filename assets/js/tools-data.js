/**
 * ToolJiva — Central Catalog Data
 * Categories, all 50 planned tools, and educational blog metadata.
 * `live: true` indicates the individual tool page is built and tested.
 */
window.TOOLJIVA_CATEGORIES = [
  {
    slug: 'developer-tools',
    name: 'Developer Tools',
    shortName: 'Developer',
    description: 'Format, validate, encode, decode, and debug JSON, JWT, URLs, UUIDs, regex, and code right in your browser.',
    icon: 'code'
  },
  {
    slug: 'text-tools',
    name: 'Text Tools',
    shortName: 'Text',
    description: 'Count words and characters, transform letter casing, clean up whitespace, sort lines, and compare text.',
    icon: 'type'
  },
  {
    slug: 'image-tools',
    name: 'Image Tools',
    shortName: 'Image',
    description: 'Compress, resize, crop, convert formats, encode to Base64, and inspect colors without uploading images.',
    icon: 'image'
  },
  {
    slug: 'web-seo-tools',
    name: 'Web & SEO Tools',
    shortName: 'Web & SEO',
    description: 'Generate meta tags, robots.txt, sitemaps, Open Graph previews, parse URLs, and encode HTML entities.',
    icon: 'globe'
  },
  {
    slug: 'security-tools',
    name: 'Security & Privacy Tools',
    shortName: 'Security',
    description: 'Generate strong passwords, cryptographic hashes, random strings, secure tokens, and QR codes locally.',
    icon: 'shield'
  },
  {
    slug: 'productivity-tools',
    name: 'Productivity Tools',
    shortName: 'Productivity',
    description: 'Convert Unix timestamps, calculate date differences, compare time zones, convert units, and view CSVs.',
    icon: 'clock'
  }
];

window.TOOLJIVA_TOOLS = [
  // Developer Tools (15)
  { id: 1, slug: 'json-formatter', name: 'JSON Formatter & Validator', category: 'developer-tools', description: 'Beautify, indent, validate, and catch syntax errors in JSON with line-level feedback.', keywords: ['json', 'format', 'pretty', 'validate', 'beautify', 'lint'], live: true, popular: true, featured: true, recent: true, icon: 'braces' },
  { id: 2, slug: 'json-minifier', name: 'JSON Minifier', category: 'developer-tools', description: 'Compress JSON payloads by stripping whitespace and line breaks while checking validity.', keywords: ['json', 'minify', 'compress', 'compact', 'size'], live: true, popular: true, featured: false, recent: true, icon: 'minimize' },
  { id: 3, slug: 'xml-formatter', name: 'XML Formatter', category: 'developer-tools', description: 'Format and indent XML documents for readable debugging and structure inspection.', keywords: ['xml', 'format', 'pretty', 'indent'], live: true, popular: false, featured: false, recent: true, icon: 'code' },
  { id: 4, slug: 'html-formatter', name: 'HTML Formatter', category: 'developer-tools', description: 'Clean up messy HTML markup with consistent indentation and nesting.', keywords: ['html', 'format', 'beautify', 'indent'], live: true, popular: false, featured: false, recent: true, icon: 'code' },
  { id: 5, slug: 'css-formatter', name: 'CSS Formatter & Minifier', category: 'developer-tools', description: 'Beautify stylesheets for editing or minify CSS rules for faster page loads.', keywords: ['css', 'format', 'minify', 'stylesheet'], live: true, popular: false, featured: false, recent: true, icon: 'code' },
  { id: 6, slug: 'js-formatter', name: 'JavaScript Formatter & Minifier', category: 'developer-tools', description: 'Format JavaScript snippets for readability or reduce whitespace for compact output.', keywords: ['javascript', 'js', 'format', 'minify'], live: true, popular: false, featured: false, recent: true, icon: 'code' },
  { id: 7, slug: 'sql-formatter', name: 'SQL Formatter', category: 'developer-tools', description: 'Organize complex SQL queries with clean line breaks and uppercase keywords.', keywords: ['sql', 'format', 'query', 'database'], live: true, popular: false, featured: false, recent: true, icon: 'database' },
  { id: 8, slug: 'base64-encoder', name: 'Base64 Encoder & Decoder', category: 'developer-tools', description: 'Encode UTF-8 text to Base64 or decode Base64 strings safely with URL-safe option.', keywords: ['base64', 'encode', 'decode', 'utf8', 'data'], live: true, popular: true, featured: true, recent: true, icon: 'binary' },
  { id: 9, slug: 'url-encoder', name: 'URL Encoder & Decoder', category: 'developer-tools', description: 'Percent-encode query parameters and full URLs or decode encoded strings accurately.', keywords: ['url', 'encode', 'decode', 'percent', 'uri'], live: true, popular: true, featured: false, recent: true, icon: 'link' },
  { id: 10, slug: 'jwt-decoder', name: 'JWT Decoder', category: 'developer-tools', description: 'Inspect JSON Web Token headers, payloads, and expiration claims locally without uploading tokens.', keywords: ['jwt', 'token', 'decode', 'auth', 'bearer'], live: true, popular: true, featured: true, recent: true, icon: 'key' },
  { id: 11, slug: 'uuid-generator', name: 'UUID Generator', category: 'developer-tools', description: 'Generate cryptographically random UUID v4 identifiers in bulk with uppercase and hyphen toggles.', keywords: ['uuid', 'guid', 'v4', 'generate', 'id'], live: true, popular: true, featured: false, recent: true, icon: 'fingerprint' },
  { id: 12, slug: 'lorem-ipsum-generator', name: 'Lorem Ipsum Generator', category: 'developer-tools', description: 'Generate placeholder paragraphs, sentences, or words for design mockups and layouts.', keywords: ['lorem', 'ipsum', 'placeholder', 'dummy', 'text'], live: true, popular: false, featured: false, recent: true, icon: 'type' },
  { id: 13, slug: 'regex-tester', name: 'Regex Tester', category: 'developer-tools', description: 'Test JavaScript regular expressions with live match highlighting, flags, and capture groups.', keywords: ['regex', 'regexp', 'regular expression', 'test', 'match'], live: true, popular: true, featured: true, recent: true, icon: 'search' },
  { id: 14, slug: 'cron-expression-generator', name: 'Cron Expression Generator', category: 'developer-tools', description: 'Build and explain standard cron schedules for Linux jobs and cloud automation.', keywords: ['cron', 'schedule', 'expression', 'crontab'], live: true, popular: false, featured: false, recent: true, icon: 'clock' },
  { id: 15, slug: 'markdown-previewer', name: 'Markdown Previewer', category: 'developer-tools', description: 'Write Markdown and preview rendered HTML side by side with instant export.', keywords: ['markdown', 'preview', 'md', 'html'], live: true, popular: true, featured: false, recent: true, icon: 'file-text' },

  // Text Tools (10)
  { id: 16, slug: 'word-counter', name: 'Word Counter', category: 'text-tools', description: 'Count words, characters, sentences, paragraphs, and estimated reading and speaking time.', keywords: ['word', 'counter', 'count', 'reading time', 'sentences'], live: true, popular: true, featured: false, recent: true, icon: 'file-text' },
  { id: 17, slug: 'character-counter', name: 'Character Counter', category: 'text-tools', description: 'Measure characters with and without spaces for SEO titles, meta descriptions, and social posts.', keywords: ['character', 'counter', 'length', 'limit'], live: true, popular: false, featured: false, recent: true, icon: 'type' },
  { id: 18, slug: 'case-converter', name: 'Case Converter', category: 'text-tools', description: 'Convert text between UPPERCASE, lowercase, Title Case, Sentence case, camelCase, snake_case, and kebab-case.', keywords: ['case', 'convert', 'uppercase', 'lowercase', 'camelcase', 'title'], live: true, popular: true, featured: false, recent: true, icon: 'type' },
  { id: 19, slug: 'remove-duplicate-lines', name: 'Remove Duplicate Lines', category: 'text-tools', description: 'Deduplicate lists and log files while optionally trimming whitespace and ignoring case.', keywords: ['duplicate', 'lines', 'remove', 'unique'], live: true, popular: false, featured: false, recent: true, icon: 'list' },
  { id: 20, slug: 'text-diff-checker', name: 'Text Diff Checker', category: 'text-tools', description: 'Compare two blocks of text line by line to spot additions, removals, and edits.', keywords: ['diff', 'compare', 'text', 'changes'], live: true, popular: true, featured: false, recent: true, icon: 'diff' },
  { id: 21, slug: 'text-sorter', name: 'Text Sorter', category: 'text-tools', description: 'Sort lines alphabetically, numerically, by length, or in reverse order.', keywords: ['sort', 'alphabetical', 'lines', 'order'], live: true, popular: false, featured: false, recent: true, icon: 'list' },
  { id: 22, slug: 'find-and-replace', name: 'Find & Replace', category: 'text-tools', description: 'Search and replace plain text or regex patterns across large snippets instantly.', keywords: ['find', 'replace', 'search', 'text'], live: true, popular: false, featured: false, recent: true, icon: 'search' },
  { id: 23, slug: 'remove-extra-spaces', name: 'Remove Extra Spaces', category: 'text-tools', description: 'Strip duplicate spaces, trailing whitespace, and blank lines from copied text.', keywords: ['spaces', 'trim', 'whitespace', 'clean'], live: true, popular: false, featured: false, recent: true, icon: 'type' },
  { id: 24, slug: 'text-reverser', name: 'Text Reverser', category: 'text-tools', description: 'Reverse characters, word order, or individual lines in a single click.', keywords: ['reverse', 'text', 'flip', 'backwards'], live: true, popular: false, featured: false, recent: true, icon: 'refresh' },
  { id: 25, slug: 'slug-generator', name: 'Slug Generator', category: 'text-tools', description: 'Turn article titles and product names into clean, SEO-friendly URL slugs.', keywords: ['slug', 'url', 'seo', 'permalink'], live: true, popular: false, featured: false, recent: true, icon: 'link' },

  // Image Tools (6)
  { id: 26, slug: 'image-compressor', name: 'Image Compressor', category: 'image-tools', description: 'Compress JPEG, PNG, and WebP images client-side using HTML5 Canvas quality controls.', keywords: ['image', 'compress', 'optimize', 'jpeg', 'webp'], live: true, popular: true, featured: false, recent: true, icon: 'image' },
  { id: 27, slug: 'image-resizer', name: 'Image Resizer', category: 'image-tools', description: 'Resize photos by exact pixel dimensions or aspect ratio presets without leaving your browser.', keywords: ['image', 'resize', 'dimensions', 'scale'], live: true, popular: false, featured: false, recent: true, icon: 'image' },
  { id: 28, slug: 'image-to-base64', name: 'Image to Base64 Converter', category: 'image-tools', description: 'Convert local image files into Base64 Data URLs for HTML and CSS embedding.', keywords: ['image', 'base64', 'data url', 'encode'], live: true, popular: false, featured: false, recent: true, icon: 'binary' },
  { id: 29, slug: 'image-format-converter', name: 'Image Format Converter', category: 'image-tools', description: 'Convert images between PNG, JPEG, and WebP formats directly in your browser.', keywords: ['image', 'convert', 'png', 'jpg', 'webp'], live: true, popular: false, featured: false, recent: true, icon: 'image' },
  { id: 30, slug: 'image-cropper', name: 'Image Cropper', category: 'image-tools', description: 'Crop images to custom areas or standard aspect ratios like 1:1, 4:3, and 16:9.', keywords: ['image', 'crop', 'cut', 'aspect ratio'], live: true, popular: false, featured: false, recent: true, icon: 'image' },
  { id: 31, slug: 'color-picker-from-image', name: 'Color Picker from Image', category: 'image-tools', description: 'Sample HEX, RGB, and HSL color values directly from any image pixel.', keywords: ['color', 'picker', 'eyedropper', 'hex', 'rgb'], live: true, popular: false, featured: false, recent: true, icon: 'image' },

  // Web & SEO Tools (7)
  { id: 32, slug: 'meta-tag-generator', name: 'Meta Tag Generator', category: 'web-seo-tools', description: 'Build clean SEO meta tags, Open Graph cards, and Twitter Card markup with live length counters.', keywords: ['meta', 'tag', 'seo', 'open graph', 'twitter card'], live: true, popular: true, featured: true, recent: true, icon: 'globe' },
  { id: 33, slug: 'robots-txt-generator', name: 'Robots.txt Generator', category: 'web-seo-tools', description: 'Create valid robots.txt crawl rules with user-agent directives and sitemap URLs.', keywords: ['robots.txt', 'seo', 'crawler', 'googlebot'], live: true, popular: false, featured: false, recent: true, icon: 'globe' },
  { id: 34, slug: 'sitemap-xml-generator', name: 'Sitemap XML Generator', category: 'web-seo-tools', description: 'Generate properly formatted XML sitemaps for search engines from a list of URLs.', keywords: ['sitemap', 'xml', 'seo', 'urls'], live: true, popular: false, featured: false, recent: true, icon: 'globe' },
  { id: 35, slug: 'open-graph-preview', name: 'Open Graph Preview', category: 'web-seo-tools', description: 'Preview how page titles, descriptions, and images appear when shared on social networks.', keywords: ['open graph', 'og', 'social', 'preview'], live: true, popular: false, featured: false, recent: true, icon: 'globe' },
  { id: 36, slug: 'url-parser', name: 'URL Parser', category: 'web-seo-tools', description: 'Break any URL into protocol, host, port, pathname, query parameters, and hash fragment.', keywords: ['url', 'parser', 'query', 'params', 'host'], live: true, popular: false, featured: false, recent: true, icon: 'link' },
  { id: 37, slug: 'http-header-analyzer', name: 'HTTP Header Analyzer', category: 'web-seo-tools', description: 'Inspect pasted HTTP response headers for security, caching, and content-type issues.', keywords: ['http', 'header', 'security', 'csp', 'cache'], live: true, popular: false, featured: false, recent: true, icon: 'globe' },
  { id: 38, slug: 'html-entity-encoder', name: 'HTML Entity Encoder & Decoder', category: 'web-seo-tools', description: 'Escape special HTML characters into safe entities or decode entities back to readable text.', keywords: ['html', 'entity', 'escape', 'encode', 'decode'], live: true, popular: false, featured: false, recent: true, icon: 'code' },

  // Security & Privacy Tools (6)
  { id: 39, slug: 'password-generator', name: 'Password Generator', category: 'security-tools', description: 'Create strong, customizable passwords using cryptographically secure browser randomness.', keywords: ['password', 'generator', 'strong', 'secure', 'random'], live: true, popular: true, featured: true, recent: true, icon: 'shield' },
  { id: 40, slug: 'password-strength-checker', name: 'Password Strength Checker', category: 'security-tools', description: 'Estimate password entropy and spot common weaknesses entirely offline in your browser.', keywords: ['password', 'strength', 'entropy', 'check'], live: true, popular: false, featured: false, recent: true, icon: 'shield' },
  { id: 41, slug: 'hash-generator', name: 'Hash Generator (SHA-256, 384, 512)', category: 'security-tools', description: 'Compute SHA-256, SHA-384, SHA-512, and SHA-1 digests locally using the Web Crypto API.', keywords: ['hash', 'sha256', 'sha384', 'sha512', 'checksum', 'crypto'], live: true, popular: true, featured: false, recent: true, icon: 'lock' },
  { id: 42, slug: 'random-string-generator', name: 'Random String Generator', category: 'security-tools', description: 'Generate random alphanumeric, hex, or custom-alphabet strings for IDs and test fixtures.', keywords: ['random', 'string', 'generate', 'hex'], live: true, popular: false, featured: false, recent: true, icon: 'key' },
  { id: 43, slug: 'secure-token-generator', name: 'Secure Token Generator', category: 'security-tools', description: 'Generate API keys, CSRF tokens, and session secrets using crypto.getRandomValues.', keywords: ['token', 'api key', 'secret', 'secure'], live: true, popular: false, featured: false, recent: true, icon: 'key' },
  { id: 44, slug: 'qr-code-generator', name: 'QR Code Generator', category: 'security-tools', description: 'Generate downloadable QR codes for URLs, Wi-Fi credentials, and plain text locally.', keywords: ['qr', 'code', 'generator', 'scan'], live: true, popular: true, featured: false, recent: true, icon: 'grid' },

  // Productivity Tools (6)
  { id: 45, slug: 'timestamp-converter', name: 'Timestamp Converter', category: 'productivity-tools', description: 'Convert Unix epoch timestamps (seconds or milliseconds) to human-readable UTC and local dates.', keywords: ['timestamp', 'unix', 'epoch', 'date', 'converter'], live: true, popular: true, featured: false, recent: true, icon: 'clock' },
  { id: 46, slug: 'date-difference-calculator', name: 'Date Difference Calculator', category: 'productivity-tools', description: 'Calculate exact years, months, days, weeks, and hours between any two dates.', keywords: ['date', 'difference', 'calculator', 'days'], live: true, popular: false, featured: false, recent: true, icon: 'clock' },
  { id: 47, slug: 'time-zone-converter', name: 'Time Zone Converter', category: 'productivity-tools', description: 'Compare meeting times across major global time zones with DST awareness.', keywords: ['timezone', 'time', 'zone', 'convert', 'utc'], live: true, popular: false, featured: false, recent: true, icon: 'clock' },
  { id: 48, slug: 'unit-converter', name: 'Unit Converter', category: 'productivity-tools', description: 'Convert length, weight, temperature, area, speed, and volume units quickly.', keywords: ['unit', 'converter', 'metric', 'imperial'], live: true, popular: false, featured: false, recent: true, icon: 'refresh' },
  { id: 49, slug: 'file-size-converter', name: 'File Size Converter', category: 'productivity-tools', description: 'Convert between bytes, KB, MB, GB, TB and binary IEC units (KiB, MiB, GiB).', keywords: ['file', 'size', 'bytes', 'mb', 'gb', 'kib'], live: true, popular: false, featured: false, recent: true, icon: 'database' },
  { id: 50, slug: 'csv-viewer', name: 'CSV Viewer', category: 'productivity-tools', description: 'Paste or open local CSV files to inspect rows in a clean, searchable table.', keywords: ['csv', 'viewer', 'table', 'spreadsheet'], live: true, popular: false, featured: false, recent: true, icon: 'grid' }
];

window.TOOLJIVA_ARTICLES = [
  {
    slug: 'how-to-format-json-online',
    title: 'How to Format JSON Online Safely (Without Leaking Data)',
    category: 'Web Development',
    excerpt: 'Learn how browser-side JSON formatting works, how to fix common syntax errors, and why keeping sensitive API payloads local matters.',
    readTime: '6 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'json-formatter-vs-json-minifier',
    title: 'JSON Formatter vs JSON Minifier: When to Use Each',
    category: 'Developer Productivity',
    excerpt: 'Understand the exact difference between formatting (pretty-printing) and minifying JSON, including byte savings and real-world API tradeoffs.',
    readTime: '5 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'how-to-decode-jwt-tokens',
    title: 'How to Decode JWT Tokens and Read Claims Safely',
    category: 'Web Security',
    excerpt: 'Learn how JSON Web Token headers, payloads, and signatures work, how to inspect expiration claims, and why decoding is not verification.',
    readTime: '7 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'common-json-errors-and-fixes',
    title: 'Common JSON Errors and How to Fix Them',
    category: 'Web Development',
    excerpt: 'Fix the most frequent JSON syntax errors including trailing commas, single quotes, unescaped quotes, and stray comments.',
    readTime: '6 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'base64-encoding-explained',
    title: 'Base64 Encoding Explained (With UTF-8 Examples)',
    category: 'JavaScript Tutorials',
    excerpt: 'Understand how Base64 converts binary bytes into safe ASCII text, why output grows by 33%, and when to use URL-safe Base64.',
    readTime: '6 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'how-to-compress-images-online',
    title: 'How to Compress Images Online Without Losing Quality',
    category: 'Image Optimization',
    excerpt: 'Shrink JPEG, PNG, and WebP photos locally inside your browser using HTML5 Canvas quality and max-width controls.',
    readTime: '5 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'how-to-generate-secure-random-tokens',
    title: 'How to Generate Secure Random Tokens in JavaScript',
    category: 'Web Security',
    excerpt: 'Learn why crypto.getRandomValues() replaces Math.random() for API keys, CSRF tokens, and session secrets.',
    readTime: '6 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'how-to-test-regular-expressions',
    title: 'How to Test Regular Expressions Step by Step',
    category: 'Programming Tips',
    excerpt: 'Debug JavaScript regex patterns cleanly using visual match highlighting, flags (g, i, m), and capture groups.',
    readTime: '6 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'url-encoding-decoding-explained',
    title: 'URL Encoding and Decoding Explained (encodeURI vs encodeURIComponent)',
    category: 'Web Development',
    excerpt: 'Understand percent-encoding (%20, %26, %3F) and the exact difference between encodeURI and encodeURIComponent in JavaScript.',
    readTime: '5 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'optimize-images-faster-websites',
    title: 'How to Optimize Images for Faster Websites (Core Web Vitals)',
    category: 'Image Optimization',
    excerpt: 'Improve Largest Contentful Paint (LCP) and Cumulative Layout Shift (CLS) by resizing, compressing, and converting images to WebP.',
    readTime: '6 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'how-to-generate-uuids',
    title: 'How to Generate UUIDs (v4) in Modern Browsers',
    category: 'Developer Productivity',
    excerpt: 'Generate collision-resistant 128-bit UUID v4 identifiers natively using crypto.randomUUID() without external packages.',
    readTime: '5 min read',
    date: '2026-12-16',
    live: true
  },
  {
    slug: 'how-to-create-seo-meta-tags',
    title: 'How to Create SEO-Friendly Meta Tags & Open Graph Cards',
    category: 'SEO Tutorials',
    excerpt: 'Write unique page titles, concise meta descriptions, canonical tags, and Open Graph markup that look great in search and social feeds.',
    readTime: '6 min read',
    date: '2026-12-16',
    live: true
  }
];

window.TOOLJIVA_ICONS = {
  logo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 7v10l8 5 8-5V7l-8-5z"/><path d="M12 22V12"/><path d="M20 7l-8 5-8-5"/></svg>',
  code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  braces: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1"/><path d="M16 21h1a2 2 0 0 0 2-2v-5a2 2 0 0 1 2-2 2 2 0 0 1-2-2V5a2 2 0 0 0-2-2h-1"/></svg>',
  minimize: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3"/></svg>',
  binary: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="14" y="14" width="4" height="6" rx="2"/><rect x="6" y="4" width="4" height="6" rx="2"/><path d="M6 20h4"/><path d="M14 10h4"/><path d="M6 14h2v6"/><path d="M14 4h2v6"/></svg>',
  link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
  key: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="5.5"/><path d="M21 2l-9.6 9.6"/><path d="M15.5 7.5l3 3L22 7l-3-3"/></svg>',
  fingerprint: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12C2 6.5 6.5 2 12 2a10 10 0 0 1 8 4"/><path d="M5 19.5C5.5 18 6 15 6 12c0-.7.12-1.37.34-2"/><path d="M17.29 21.02c.12-.6.43-2.3.5-3.02"/><path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4"/><path d="M8.65 22c.21-.66.45-1.32.57-2"/><path d="M14 13.12c0 2.38 0 6.38-1 8.88"/><path d="M2 16h.01"/><path d="M21.8 16c.2-2 .131-5.354 0-6"/><path d="M9 6.8a6 6 0 0 1 9 5.2c0 .47 0 1.17-.02 2"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/></svg>',
  type: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>',
  'file-text': '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
  image: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
  globe: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
  shield: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
  database: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>',
  list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
  diff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v14"/><path d="M5 10h14"/><path d="M5 21h14"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>',
  grid: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>'
};
