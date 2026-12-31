import fs from 'fs';
import path from 'path';
import { CANCEL_GUIDES, MYUPI_NOTE, GUIDE_PAY_METHODS } from '../src/data/guides';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function replaceMeta(html: string, title: string, description: string): string {
  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  return html
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
    .replace(
      /<meta name="description" content="[^"]*"\s*\/?>/,
      `<meta name="description" content="${safeDesc}" />`
    )
    .replace(
      /<meta property="og:title" content="[^"]*"\s*\/?>/,
      `<meta property="og:title" content="${safeTitle}" />`
    )
    .replace(
      /<meta property="og:description" content="[^"]*"\s*\/?>/,
      `<meta property="og:description" content="${safeDesc}" />`
    );
}

function replaceRoot(html: string, innerHtml: string): string {
  const markerStart = '<div id="root">';
  const startIdx = html.indexOf(markerStart);
  if (startIdx === -1) return html;
  const endMarker = '</div><!--/prerender-->';
  const endIdx = html.indexOf(endMarker, startIdx);
  if (endIdx !== -1) {
    return `${html.slice(0, startIdx)}${markerStart}${innerHtml}${endMarker}${html.slice(endIdx + endMarker.length)}`;
  }
  const simpleEnd = html.indexOf('</div>', startIdx);
  if (simpleEnd === -1) return html;
  return `${html.slice(0, startIdx)}${markerStart}${innerHtml}${endMarker}${html.slice(simpleEnd + '</div>'.length)}`;
}

function renderShell(content: string): string {
  return `<div class="relative min-h-[100dvh] bg-[var(--bg-page)] text-black overflow-x-clip">
    <div class="relative z-10">
      <div class="sticky top-[max(12px,env(safe-area-inset-top))] sm:top-[20px] z-50 w-full px-3 sm:px-6 lg:px-10 pl-[62px] sm:pl-[86px] pr-[62px] sm:pr-[86px] pointer-events-none">
        <div class="max-w-[1220px] mx-auto relative pointer-events-auto">
          <header class="liquid-glass-nav h-[48px] sm:h-[56px] rounded-full pl-4 pr-2 sm:pl-6 sm:pr-2.5 flex items-center justify-between gap-2 sm:gap-4">
            <a href="/" aria-label="ByeFee Home" class="inline-flex items-center shrink-0 py-1">
              <picture class="inline-flex items-center shrink-0">
                <source srcset="/assets/byefee-logo.webp" type="image/webp" />
                <img src="/assets/byefee-logo.png" alt="ByeFee" width="400" height="122" decoding="async" class="byefee-logo block w-auto select-none shrink-0 h-[19px] sm:h-[22px]" />
              </picture>
            </a>
            <a href="/auth" class="liquid-glass-cta inline-flex items-center justify-center rounded-full px-4 h-9 text-[13px] font-medium">Login</a>
          </header>
        </div>
      </div>
      <main class="min-h-[100dvh]">${content}</main>
    </div>
  </div>`;
}

export function buildHomePrerenderHtml(): string {
  return renderShell(`
    <section id="home" class="max-w-[1600px] mx-auto px-5 sm:px-10 lg:px-16 xl:px-24 pt-8 sm:pt-14 lg:pt-16 pb-8 sm:pb-10 min-h-[calc(100dvh-76px)] flex flex-col justify-between gap-10">
      <div class="grid grid-cols-1 lg:grid-cols-12 items-center gap-8 sm:gap-10 lg:gap-8 my-auto">
        <div class="hero-copy lg:col-span-6 xl:col-span-6 flex flex-col items-start">
          <div class="inline-flex items-center gap-2 sm:gap-2.5 mb-5 sm:mb-6 text-[12px] sm:text-[13px] font-medium text-black">
            <span>No bank login · No UPI PIN · No SMS reading</span>
          </div>
          <h1 class="font-display font-bold text-[clamp(2.35rem,5.4vw,4.75rem)] leading-[1.02] tracking-[-0.045em] text-black text-balance mb-5 sm:mb-6 max-w-[13ch]">
            Cancel smarter, save faster
          </h1>
          <p class="font-body text-[clamp(1rem,1.4vw,1.1875rem)] leading-[1.52] tracking-[-0.015em] text-black max-w-[44ch] mb-7 sm:mb-8">
            Add your subscriptions and free trials, see the last safe day to cancel, and leave before you are charged with ByeFee.
          </p>
          <a href="/dashboard" class="liquid-glass-cta inline-flex items-center justify-center rounded-full px-6 py-3.5 text-[15px] font-medium">
            Get Started Now
          </a>
        </div>
        <div class="lg:col-span-6 xl:col-span-6 flex items-center justify-center lg:justify-end">
          <div aria-hidden="true" class="w-full h-[320px] sm:h-[460px] lg:h-[540px] xl:h-[580px] rounded-[24px]"></div>
        </div>
      </div>
      <div class="hero-logos w-full pt-8 sm:pt-10 pb-4 sm:pb-6 border-t border-black/[0.08]">
        <p class="text-center text-[12px] sm:text-[13px] font-medium text-black mb-6 sm:mb-7 px-2">
          Track plans from the apps you use. ByeFee is not affiliated with them.
        </p>
        <ul class="flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-10 lg:gap-x-14 xl:gap-x-24 gap-y-4 sm:gap-y-5 font-display font-bold text-[16px] sm:text-[18px] tracking-[-0.02em] text-black">
          <li>Netflix</li><li>Spotify</li><li>Prime Video</li><li>JioHotstar</li><li>YouTube</li>
        </ul>
      </div>
    </section>
  `);
}

function buildGuidesIndexHtml(): string {
  const cards = CANCEL_GUIDES.map(
    (g) => `<a href="/guides/${escapeHtml(g.slug)}" class="liquid-glass-card rounded-[20px] p-5 block">
      <h2 class="font-display font-bold text-[18px] text-black">${escapeHtml(g.name)}</h2>
      <p class="text-[13px] text-black/75 mt-1">${escapeHtml(g.category)}</p>
    </a>`
  ).join('');
  return renderShell(`
    <section class="max-w-[1100px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-20">
      <h1 class="font-display font-bold text-[clamp(2rem,4vw,3rem)] tracking-[-0.035em] text-black mb-3">Cancel Guides</h1>
      <p class="text-[16px] leading-[1.6] text-black mb-8 max-w-[60ch]">
        Step-by-step instructions to cancel popular subscriptions in India by payment method.
      </p>
      <div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-10">${cards}</div>
      <div class="liquid-glass-card rounded-[20px] p-6">
        <h2 class="font-display font-bold text-[20px] text-black mb-2">${escapeHtml(MYUPI_NOTE.title)}</h2>
        <p class="text-[14px] leading-[1.6] text-black mb-3">${escapeHtml(MYUPI_NOTE.intro)}</p>
        <ol class="list-decimal pl-5 space-y-1 text-[14px] text-black">
          ${MYUPI_NOTE.steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
        </ol>
      </div>
    </section>
  `);
}

function buildGuideDetailHtml(slug: string): { title: string; description: string; body: string } | null {
  const guide = CANCEL_GUIDES.find((g) => g.slug === slug);
  if (!guide) return null;
  const title = `How to cancel ${guide.name} — ByeFee`;
  const description = `Step-by-step guide to cancel ${guide.name} (${guide.category}) on UPI automatic payments, cards, Google Play, Apple, and netbanking.`;
  const firstMethod = GUIDE_PAY_METHODS[0];
  const steps = guide.stepsByMethod[firstMethod] || [];
  const body = renderShell(`
    <article class="max-w-[820px] mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-20">
      <a href="/guides" class="inline-block text-[13px] font-medium text-black/75 mb-4">← All cancel guides</a>
      <h1 class="font-display font-bold text-[clamp(2rem,4vw,2.75rem)] tracking-[-0.035em] text-black mb-3">How to cancel ${escapeHtml(guide.name)}</h1>
      <p class="text-[15px] leading-[1.6] text-black mb-6">${escapeHtml(guide.note)}</p>
      <section class="liquid-glass-card rounded-[20px] p-6 mb-6">
        <h2 class="font-display font-bold text-[20px] text-black mb-3">${escapeHtml(firstMethod)}</h2>
        <ol class="list-decimal pl-5 space-y-2 text-[15px] leading-[1.6] text-black">
          ${steps.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}
        </ol>
      </section>
      <section class="liquid-glass-card rounded-[20px] p-6">
        <h2 class="font-display font-bold text-[18px] text-black mb-2">${escapeHtml(MYUPI_NOTE.title)}</h2>
        <p class="text-[14px] leading-[1.6] text-black">${escapeHtml(MYUPI_NOTE.intro)}</p>
      </section>
    </article>
  `);
  return { title, description, body };
}

function main() {
  const distDir = path.resolve(import.meta.dirname, '..', 'dist');
  const indexPath = path.join(distDir, 'index.html');
  if (!fs.existsSync(indexPath)) {
    throw new Error('dist/index.html not found. Run vite build first.');
  }

  const baseTemplate = fs.readFileSync(indexPath, 'utf8');

  // Pre-render /guides/index.html
  const guidesDir = path.join(distDir, 'guides');
  fs.mkdirSync(guidesDir, { recursive: true });
  const guidesHtml = replaceRoot(
    replaceMeta(
      baseTemplate,
      'Cancel Guides — ByeFee',
      'Step-by-step instructions to cancel popular subscriptions and automatic payments in India.'
    ),
    buildGuidesIndexHtml()
  );
  fs.writeFileSync(path.join(guidesDir, 'index.html'), guidesHtml, 'utf8');

  // Pre-render /guides/<slug>/index.html for every guide
  for (const guide of CANCEL_GUIDES) {
    const rendered = buildGuideDetailHtml(guide.slug);
    if (!rendered) continue;
    const dir = path.join(guidesDir, guide.slug);
    fs.mkdirSync(dir, { recursive: true });
    const html = replaceRoot(
      replaceMeta(baseTemplate, rendered.title, rendered.description),
      rendered.body
    );
    fs.writeFileSync(path.join(dir, 'index.html'), html, 'utf8');
  }

  console.log(`Prerendered home + guides index + ${CANCEL_GUIDES.length} guide pages.`);
}

// Run when invoked directly via `tsx scripts/prerender.ts`
const isEntry = process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isEntry) {
  main();
}
