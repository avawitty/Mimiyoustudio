import {readFileSync} from 'node:fs';

const origin = 'https://www.mimi.you';
const pages = {
  'ai-zine-maker': ['AI zine maker', 'Start with a sentence you cannot shake. Build a cover, two acts and a closing page around it.', 'Write the sentence in Journal. Add an image that complicates it. Give Act I the literal scene and Act II the memory behind it. Save the shortest line for the conclusion.'],
  'digital-magazine-maker': ['Digital magazine maker', 'Edit a collection of ideas into a single issue with a recurring visual theme.', 'Name the issue after a question. Choose a lead story and a contrasting second voice. Repeat one colour or framing device between stories so readers recognise the issue even without its masthead.'],
  'ai-moodboard-generator': ['AI moodboard generator', 'Turn a set of references into a visual direction you can explain to a collaborator.', 'Pick one image for light, one for texture and one for composition. Describe what to borrow from each in your brief. Test the direction on a cover and remove any reference that adds noise.'],
  'visual-journal': ['Visual journal', 'Pair a small detail from your day with a photograph and a line of reflection.', 'Try writing about the same window at three different hours. Keep the frame fixed and let the light change. Before publishing, check every page for names, locations and other personal details.'],
  'brand-identity-generator': ['AI brand identity generator', 'Use Axis 10 to translate references into a consistent visual identity and style sheet.', 'Choose three samples that feel like the same brand. Identify the recurring type, spacing and palette. Apply the resulting direction to both a magazine cover and a quiet text page to test its range.'],
  'photo-zine-maker': ['Photo zine maker', 'Sequence photographs into a short visual story with a clear opening and a final pause.', 'Begin wide to establish a place. Cut to a gesture, then to a detail. Close with a quieter view of the opening scene. Read without captions first to check the sequence.'],
  'fashion-zine-maker': ['Fashion zine maker', 'Build a fashion story around a silhouette, fabric or movement.', 'Pair a full look with a detail of its construction. Use the same light across the sequence. Credit the stylist, photographer and models with permission before sharing.'],
  'editorial-design': ['AI editorial design studio', 'Give a digital publication rhythm through scale, contrast and space.', 'Place a short headline against a full image. Follow it with a quieter page of text. Preview at phone size and shorten any line that competes with the focal point.'],
  examples: ['Digital zine examples', 'Read three studio editions and compare how each opens a story.', 'Study the covers first. What does the title promise? Open an edition and look for the first page that changes your interpretation. Try that turn in your own sequence.'],
  'how-to-make-a-zine': ['How to make a digital zine in five steps', 'Go from a blank journal entry to a short edition ready for review.', '1. Choose one question.\n2. Write a paragraph in Journal and add references you have permission to use.\n3. Choose a cover image that hints at the question.\n4. Shape the two acts and conclusion, then generate and review the result.\n5. Check credits, personal details and visibility before sharing.'],
  about: ['About Mimi::you', 'Mimi Studio is an AI-assisted editorial studio for zines, visual journals, moodboards and creative identity.', 'Aesthetic Intelligence is our name for recognising the choices that shape your taste. Axis 10 brings those choices into a style sheet. The Sovereign Folio brings your editorial work together.'],
  explore: ['Explore', 'A selection of public editions from Mimi Studio.', 'Open a cover to read the edition. Each explores a different relationship between personal experience and visual culture.'],
  journal: ['The Mimi Index', 'Field notes on independent publishing, visual culture and aesthetic intelligence.', 'Try this editing exercise. Take the strongest line out of a draft and use it as a title. Read the remaining text aloud. If the story still holds, you have found a cover line.']
};

const escape = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const link = ([slug,[title]]) => `<a href="/${slug}">${escape(title)}</a>`;
const entries = Object.entries(pages);

export function renderDiscovery(slug) {
  const [title, description, body] = pages[slug];
  const url = origin + '/' + slug;
  const editions = JSON.parse(readFileSync('src/data/foundationalZines.json','utf8'))
    .filter(e => ['mimi-you','psyche-and-the-feed','solitairia'].includes(e.slug)
      && e.lifecycleState === 'published' && e.isPublic === true && e.visibility === 'public' && e.allowSearchIndexing !== false
      && /^\/assets\/[\w./-]+$/.test(e.coverImageUrl));
  const graph = {
    '@context':'https://schema.org', '@type':slug === 'explore' ? 'CollectionPage' : 'WebPage',
    name:title, description, url,
    breadcrumb:{'@type':'BreadcrumbList',itemListElement:['Mimi::you',title].map((name,i) =>
      ({'@type':'ListItem',position:i+1,name,item:i ? url : origin+'/'}))}
  };
  const links = slug === 'journal' ? entries.filter(([key]) => key.includes('maker') || key.startsWith('how-')) : entries;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)} | Mimi::you</title><link rel="canonical" href="${url}">
<meta name="description" content="${escape(description)}">
<meta property="og:title" content="${escape(title)} | Mimi::you">
<meta property="og:description" content="${escape(description)}">
<meta property="og:type" content="website"><meta property="og:url" content="${url}">
<meta property="og:image" content="${origin}/opengraph.png">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${JSON.stringify(graph).replaceAll('<','\\u003c')}</script>
<style>
body{background:#fdfbf7;color:#231f1c;margin:0 auto;padding:4vw 6vw;max-width:1050px;font:1.25rem/1.5 Georgia,serif}
nav,footer,section{display:flex;gap:1rem;flex-wrap:wrap;border-top:1px solid;padding:1.2rem 0}
nav,footer,.cta{font: .85rem/1.6 monospace}nav a:first-child{margin-right:auto}
a{color:inherit;text-underline-offset:.25em}a:hover{color:#943e24}
h1{font:normal clamp(2.7rem,8vw,6rem)/1 Georgia;letter-spacing:-.05em;margin:7vw 0 2rem}
p{max-width:58ch;white-space:pre-line}h1+p{font-size:1.45em;font-style:italic;max-width:42ch}
.cta{display:inline-block;background:#231f1c;color:white;padding:.8rem 1.5rem;margin:1rem 0 4rem}
.cta:hover{background:#943e24;color:white}section a{flex:1 1 210px}img{width:100%;aspect-ratio:4/5;object-fit:contain;background:#eeeae4}
</style></head><body><nav><a href="/">Mimi::you</a><a href="/colophon">Colophon</a><a href="/field-guide">Field Guide</a><a href="/explore">Explore</a><a href="/journal">Journal</a></nav>
<main><h1>${escape(title)}</h1><p>${escape(description)}</p><p>${escape(body)}</p>
<a class="cta" href="/">Open the studio →</a>
<section aria-label="Studio editions">${editions.map(e=>`<a href="/z/${e.slug}"><img loading="lazy" alt="" src="${escape(e.coverImageUrl)}">${escape(e.title)}</a>`).join('')}</section>
</main><footer><a href="/colophon">Colophon</a><a href="/field-guide">Field Guide</a>${links.filter(([key])=>key!==slug).map(link).join('')}</footer>
<button hidden id="allow-analytics">Allow Google Analytics for this page view and studio link clicks</button>
<script src="/discovery-analytics.js" defer></script></body></html>`;
}

export function discoveryPages() {
  return {
    name:'mimi-discovery',
    configureServer(server) {
      server.middlewares.use((req,res,next)=>{
        const slug = req.url.split('?')[0].slice(1);
        if (!Object.hasOwn(pages,slug)) return next();
        res.setHeader('Content-Type','text/html; charset=utf-8');
        res.end(renderDiscovery(slug));
      });
    },
    generateBundle() {
      for (const [slug] of entries) this.emitFile({type:'asset',fileName:slug+'/index.html',source:renderDiscovery(slug)});
    }
  };
}
