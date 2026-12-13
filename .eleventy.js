/* ==========================================================================
   Despedidas Costa Brava — Eleventy configuration
   One page per language, no third-party runtime, no cookies.
   ========================================================================== */

const fs = require('fs');
const path = require('path');

function minifyHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/>\s+</g, '><')
    .trim();
}

module.exports = function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({ 'src/assets': 'assets' });
  eleventyConfig.addPassthroughCopy({ 'src/locales': 'assets/locales' });
  eleventyConfig.addPassthroughCopy({ 'src/robots.txt': 'robots.txt' });
  eleventyConfig.addPassthroughCopy({ 'src/.htaccess': '.htaccess' });

  eleventyConfig.addFilter('json', obj => JSON.stringify(obj, null, 2));
  eleventyConfig.addFilter('replace', (str, find, replace) => String(str).split(find).join(replace));
  eleventyConfig.addShortcode('year', () => new Date().getFullYear());

  /* Critical CSS: tokens inlined so the first paint has the real palette. */
  eleventyConfig.addShortcode('criticalCSS', function () {
    const criticalPath = path.join(__dirname, 'src', 'assets', 'css', 'tokens.css');
    return fs.existsSync(criticalPath) ? `<style>${fs.readFileSync(criticalPath, 'utf8')}</style>` : '';
  });

  /* Structured data: the operator is a real, registered tour company. */
  eleventyConfig.addShortcode('jsonld', function (lang) {
    const t = this.ctx.locales?.[lang] || this.ctx.locales?.es;
    if (!t) return '';

    const packs = (t.packs?.items || [])
      .filter(item => item.price)
      .map(item => ({
        '@type': 'Offer',
        name: item.title,
        description: item.description,
        price: item.price.replace(/[^0-9.]/g, ''),
        priceCurrency: 'EUR',
        availability: 'https://schema.org/InStock',
      }));

    const data = {
      '@context': 'https://schema.org',
      '@type': 'TouristAttraction',
      name: t.site.name,
      description: t.site.description,
      url: t.site.url,
      telephone: t.site.phone,
      email: t.site.email,
      address: {
        '@type': 'PostalAddress',
        streetAddress: 'Esplanada del port s/n',
        postalCode: '17300',
        addressLocality: 'Blanes',
        addressRegion: 'Catalunya',
        addressCountry: 'ES',
      },
      makesOffer: packs,
    };

    return `<script type="application/ld+json">${JSON.stringify(data)}</script>`;
  });

  eleventyConfig.addWatchTarget('src/assets/css/');
  eleventyConfig.addWatchTarget('src/assets/js/');
  eleventyConfig.addWatchTarget('src/locales/');

  const localesDir = path.join(__dirname, 'src', 'locales');
  const locales = {};
  for (const file of fs.readdirSync(localesDir).filter(f => f.endsWith('.json'))) {
    locales[file.replace('.json', '')] = JSON.parse(fs.readFileSync(path.join(localesDir, file), 'utf8'));
  }

  eleventyConfig.addGlobalData('locales', locales);
  eleventyConfig.addGlobalData('languages', Object.keys(locales));

  eleventyConfig.addTransform('htmlmin', function (content, outputPath) {
    if (process.env.NODE_ENV === 'production' && outputPath && outputPath.endsWith('.html')) {
      return minifyHtml(content);
    }
    return content;
  });

  return {
    dir: {
      input: 'src',
      output: '_site',
      includes: '_includes',
      layouts: '_layouts',
      data: '_data',
    },
    templateFormats: ['njk', 'html'],
    htmlTemplateEngine: 'njk',
    markdownTemplateEngine: 'njk',
    passthroughFileCopy: true,
  };
};
