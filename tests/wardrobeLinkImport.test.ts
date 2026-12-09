import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractWardrobeItemsFromHtml,
  extractWardrobeItemsFromShopifyJson,
  parseExternalAffiliateLink,
  sanitizeExternalHttpUrl,
} from '../src/utils/wardrobeLinkImport';
import {
  applySharedDefaultsToDrafts,
  buildBatchWardrobeItems,
  createBatchDraftFromLinkItem,
  type BatchSharedDefaults,
} from '../src/utils/wardrobeBatchImport';

test('sanitizeExternalHttpUrl allows http/https and blocks unsafe schemes', () => {
  assert.equal(
    sanitizeExternalHttpUrl('atelier.example.com/lookbook'),
    'https://atelier.example.com/lookbook'
  );
  assert.equal(
    sanitizeExternalHttpUrl('https://shop.example.com/p/wool-coat?size=M'),
    'https://shop.example.com/p/wool-coat?size=M'
  );
  assert.equal(sanitizeExternalHttpUrl('javascript:alert(1)'), undefined);
  assert.equal(sanitizeExternalHttpUrl('data:text/html,<script>alert(1)</script>'), undefined);
  assert.equal(sanitizeExternalHttpUrl('file:///etc/passwd'), undefined);
  assert.equal(sanitizeExternalHttpUrl('localhost:3000'), undefined);
  assert.equal(sanitizeExternalHttpUrl(''), undefined);
});

test('parseExternalAffiliateLink unwraps affiliate redirects, strips tracking params, and preserves affiliateUrl', () => {
  const unwrapped = parseExternalAffiliateLink(
    'https://click.linksynergy.com/deeplink?id=abc123&murl=https%3A%2F%2Fmaison.example.com%2Fproducts%2Fcamel-trench%3Futm_source%3Dnewsletter%26fbclid%3D999%26color%3Dcamel'
  );
  assert.ok(unwrapped);
  assert.equal(unwrapped.isAffiliate, true);
  assert.equal(
    unwrapped.canonicalSourceUrl,
    'https://maison.example.com/products/camel-trench?color=camel'
  );
  assert.equal(
    unwrapped.affiliateUrl,
    'https://click.linksynergy.com/deeplink?id=abc123&murl=https%3A%2F%2Fmaison.example.com%2Fproducts%2Fcamel-trench%3Futm_source%3Dnewsletter%26fbclid%3D999%26color%3Dcamel'
  );
  assert.equal(unwrapped.hostLabel, 'maison.example.com');

  const directAffiliate = parseExternalAffiliateLink('https://shopmy.us/collections/12345');
  assert.ok(directAffiliate);
  assert.equal(directAffiliate.isAffiliate, true);
  assert.equal(directAffiliate.affiliateUrl, 'https://shopmy.us/collections/12345');

  const cleanDirect = parseExternalAffiliateLink('https://lemaire.example.com/products/coat');
  assert.ok(cleanDirect);
  assert.equal(cleanDirect.isAffiliate, false);
  assert.equal(cleanDirect.affiliateUrl, undefined);
  assert.equal(cleanDirect.canonicalSourceUrl, 'https://lemaire.example.com/products/coat');

  assert.equal(parseExternalAffiliateLink('javascript:void(0)'), null);
});

test('extractWardrobeItemsFromHtml parses single JSON-LD Product pages', () => {
  const html = `
    <!doctype html>
    <html>
      <head>
        <meta property="og:site_name" content="Atelier Verre" />
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": "Double-Breasted Espresso Wool Overcoat AW26",
            "description": "Tailored heavyweight virgin wool overcoat in deep espresso.",
            "brand": { "@type": "Brand", "name": "Atelier Verre" },
            "color": "Espresso",
            "material": "100% Virgin Wool",
            "image": ["https://cdn.verre.example.com/coat-front.jpg"],
            "offers": { "@type": "Offer", "price": "1280.00", "priceCurrency": "USD" }
          }
        </script>
      </head>
      <body><h1>Overcoat</h1></body>
    </html>
  `;

  const result = extractWardrobeItemsFromHtml(
    html,
    new URL('https://verre.example.com/products/overcoat')
  );
  assert.equal(result.mode, 'single');
  assert.equal(result.items.length, 1);
  assert.equal(result.items[0].title, 'Double-Breasted Espresso Wool Overcoat AW26');
  assert.equal(result.items[0].brandOrMaker, 'Atelier Verre');
  assert.equal(result.items[0].category, 'Outerwear');
  assert.equal(result.items[0].purchasePrice, 1280);
  assert.equal(result.items[0].color, 'Espresso');
  assert.equal(result.items[0].materials, '100% Virgin Wool');
  assert.equal(result.items[0].season, 'AW26');
  assert.equal(result.items[0].imageUrl, 'https://cdn.verre.example.com/coat-front.jpg');
});

test('extractWardrobeItemsFromHtml parses multi-item JSON-LD ItemList and HTML product card collections', () => {
  const jsonLdCollection = `
    <html>
      <head>
        <title>Autumn Uniform — Maison Sol</title>
        <meta property="og:site_name" content="Maison Sol" />
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "name": "Autumn Uniform Edit",
            "mainEntity": {
              "@type": "ItemList",
              "itemListElement": [
                {
                  "@type": "ListItem",
                  "position": 1,
                  "item": {
                    "@type": "Product",
                    "name": "Black Leather Chelsea Boots",
                    "url": "/products/chelsea-boots",
                    "image": "/img/boots.jpg",
                    "offers": { "price": "640", "priceCurrency": "USD" }
                  }
                },
                {
                  "@type": "ListItem",
                  "position": 2,
                  "item": {
                    "@type": "Product",
                    "name": "Ivory Silk Poplin Shirt",
                    "url": "/products/silk-shirt",
                    "image": "/img/shirt.jpg",
                    "offers": { "price": "390", "priceCurrency": "USD" }
                  }
                }
              ]
            }
          }
        </script>
      </head>
      <body></body>
    </html>
  `;

  const parsedLd = extractWardrobeItemsFromHtml(
    jsonLdCollection,
    new URL('https://maisonsol.example.com/collections/autumn-uniform')
  );
  assert.equal(parsedLd.mode, 'collection');
  assert.equal(parsedLd.collectionTitle, 'Autumn Uniform Edit');
  assert.equal(parsedLd.items.length, 2);
  assert.equal(parsedLd.items[0].category, 'Footwear');
  assert.equal(parsedLd.items[0].sourceUrl, 'https://maisonsol.example.com/products/chelsea-boots');
  assert.equal(parsedLd.items[1].category, 'Tops');

  const cardGridHtml = `
    <html>
      <head><title>Archive Lookbook</title></head>
      <body>
        <a href="/item/1"><img src="/cdn/trench.jpg" alt="Camel Cotton Trench Coat" /><span>$890</span></a>
        <a href="/item/2"><img src="/cdn/trousers.jpg" alt="Charcoal Pleated Wool Trousers" /><span>$420</span></a>
        <a href="javascript:alert(1)"><img src="/cdn/evil.jpg" alt="Bad Link" /></a>
      </body>
    </html>
  `;

  const parsedCards = extractWardrobeItemsFromHtml(
    cardGridHtml,
    new URL('https://archive.example.com/lookbook'),
    { mode: 'collection' }
  );
  assert.equal(parsedCards.mode, 'collection');
  assert.equal(parsedCards.items.length, 2);
  assert.equal(parsedCards.items[0].purchasePrice, 890);
  assert.equal(parsedCards.items[1].category, 'Bottoms');
  assert.equal(parsedCards.items[1].purchasePrice, 420);
});

test('extractWardrobeItemsFromShopifyJson extracts multiple garments with tags and prices', () => {
  const payload = {
    products: [
      {
        title: 'Relaxed Linen Blazer',
        handle: 'relaxed-linen-blazer',
        vendor: 'Atelier Nord',
        product_type: 'Tailoring',
        body_html: '<p>Unlined ivory flax linen blazer.</p>',
        tags: 'summer, tailored, natural fiber',
        variants: [{ price: '540.00' }],
        images: [{ src: 'https://cdn.shopify.example.com/blazer.jpg' }],
      },
      {
        title: 'Espresso Calfskin Tote Bag',
        handle: 'espresso-calfskin-tote',
        vendor: 'Atelier Nord',
        product_type: 'Accessories',
        body_html: '<p>Structured calfskin leather tote.</p>',
        tags: ['leather', 'daily uniform'],
        variants: [{ price: '720.00' }],
        images: [{ src: 'https://cdn.shopify.example.com/tote.jpg' }],
      },
    ],
  };

  const items = extractWardrobeItemsFromShopifyJson(
    payload,
    'https://nord.example.com/collections/all',
    'Atelier Nord'
  );
  assert.equal(items.length, 2);
  assert.equal(items[0].category, 'Tailoring');
  assert.equal(items[0].purchasePrice, 540);
  assert.equal(items[0].sourceUrl, 'https://nord.example.com/products/relaxed-linen-blazer');
  assert.deepEqual(items[0].tags, ['summer', 'tailored', 'natural fiber']);
  assert.equal(items[1].category, 'Objects & Accessories');
  assert.equal(items[1].materials, 'Leather');
});

test('createBatchDraftFromLinkItem and buildBatchWardrobeItems preserve remote imagery, shared tags, and sanitized links', () => {
  const shared: BatchSharedDefaults = {
    category: 'Outerwear',
    status: 'considering',
    brandOrMaker: 'Default House',
    season: 'AW 26',
    color: 'Black',
    materials: 'Wool',
    provenance: 'Curated Lookbook',
    sourceUrl: 'https://house.example.com/collections/aw26',
    affiliateUrl: 'https://shopmy.us/collections/aw26-edit',
    tags: ['archival', 'minimalist'],
  };

  const draft = createBatchDraftFromLinkItem({
    item: {
      title: 'Sculptural Wool Trench',
      brandOrMaker: 'Maison K',
      category: 'Outerwear',
      color: 'Espresso',
      materials: '100% Wool',
      purchasePrice: 980,
      imageUrl: 'https://cdn.maisonk.example.com/trench.jpg',
      sourceUrl: 'https://maisonk.example.com/products/wool-trench',
      tags: ['tailored'],
    },
    defaults: shared,
    collectionSourceUrl: shared.sourceUrl,
  });

  assert.equal(draft.sourceUrl, 'https://maisonk.example.com/products/wool-trench');
  assert.equal(draft.affiliateUrl, 'https://shopmy.us/collections/aw26-edit');
  assert.equal(draft.remoteImageUrl, 'https://cdn.maisonk.example.com/trench.jpg');
  assert.deepEqual(draft.tags, ['archival', 'minimalist', 'tailored']);

  const propagated = applySharedDefaultsToDrafts(
    [draft],
    {
      ...shared,
      affiliateUrl: 'https://rstyle.me/+updated-affiliate',
      tags: ['evening'],
    },
    'selected',
    { affiliateUrl: true, tags: true }
  );
  assert.equal(propagated[0].affiliateUrl, 'https://rstyle.me/+updated-affiliate');
  assert.ok(propagated[0].tags.includes('evening'));

  const items = buildBatchWardrobeItems({
    drafts: propagated,
    existingCount: 0,
    nowIso: '2026-12-09T10:00:00.000Z',
  });

  assert.equal(items.length, 1);
  assert.equal(items[0].imageUrl, 'https://cdn.maisonk.example.com/trench.jpg');
  assert.equal(items[0].placeholderStatus, 'user_evidence');
  assert.equal(items[0].sourceUrl, 'https://maisonk.example.com/products/wool-trench');
  assert.equal(items[0].affiliateUrl, 'https://rstyle.me/+updated-affiliate');
  assert.equal(items[0].purchasePrice, 980);
  assert.ok(items[0].aestheticTags?.includes('evening'));
});
