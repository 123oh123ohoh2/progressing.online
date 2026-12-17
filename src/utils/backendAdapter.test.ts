import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildSafeRichPostHtml,
  encodeStickerMessage,
  extractStickerFromText,
  htmlToReadableText,
  makeDmRoomId,
  mapBackendPostToPin,
  normalizeBackendCategory,
  parseBackendPostContent,
  stickerUrlToToken,
  textToSafeHtml,
} from './backendAdapter';

test('stickerUrlToToken and extractStickerFromText round-trip studio stickers', () => {
  const sharkUrl = '/assets/aistudio/sharkcat_f2075640.png';
  assert.equal(stickerUrlToToken(sharkUrl), ':sharkcat:');

  const encoded = encodeStickerMessage('nice table!', sharkUrl);
  assert.equal(encoded, 'nice table! :sharkcat:');

  const decoded = extractStickerFromText(encoded);
  assert.equal(decoded.cleanText, 'nice table!');
  assert.equal(decoded.stickerUrl, sharkUrl);
});

test('extractStickerFromText maps :817x2: alias to cozy duo sticker', () => {
  const decoded = extractStickerFromText('cozy :817x2:');
  assert.equal(decoded.cleanText, 'cozy');
  assert.equal(decoded.stickerUrl, '/assets/aistudio/817x2_5f0ed9f0.png');
});

test('htmlToReadableText strips tags safely and decodes entities', () => {
  const html = '<p>Hello &mdash; world</p><h2>Next</h2><blockquote>Keep shipping</blockquote>';
  const plain = htmlToReadableText(html);
  assert.ok(plain.includes('Hello — world'));
  assert.ok(plain.includes('Next'));
  assert.ok(plain.includes('Keep shipping'));
  assert.ok(!plain.includes('<'));
});

test('textToSafeHtml escapes raw HTML tags', () => {
  const html = textToSafeHtml('Line <script>alert(1)</script>\n\nSecond');
  assert.ok(html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<script>'));
});

test('parseBackendPostContent extracts inline images, YouTube embeds, and ignores unsafe iframes', () => {
  const html =
    '<h2>Tour</h2><div>First look</div><img src="https://czzpjylbgqlflefxgtjh.supabase.co/storage/v1/object/public/progress/a.jpg" /><iframe src="https://www.youtube-nocookie.com/embed/xXQNdUpCQzw"></iframe><iframe src="https://evil.example.com/phish"></iframe><img src="javascript:alert(1)" />';
  const parsed = parseBackendPostContent(html);
  assert.equal(parsed.inlineImages.length, 1);
  assert.equal(
    parsed.inlineImages[0],
    'https://czzpjylbgqlflefxgtjh.supabase.co/storage/v1/object/public/progress/a.jpg'
  );
  assert.ok(parsed.blocks.some((b) => b.type === 'heading' && b.text === 'Tour'));
  assert.ok(parsed.blocks.some((b) => b.type === 'image'));
  assert.ok(parsed.blocks.some((b) => b.type === 'embed' && b.kind === 'youtube'));
  assert.equal(
    parsed.blocks.filter((b) => b.type === 'embed').length,
    1
  );
});

test('buildSafeRichPostHtml embeds extra photos safely and mapBackendPostToPin preserves galleryImages', () => {
  const html = buildSafeRichPostHtml('Apartment tour', [
    'https://example.com/room1.jpg',
    'javascript:bad()',
  ]);
  assert.ok(html.includes('https://example.com/room1.jpg'));
  assert.ok(!html.includes('javascript:'));

  const pin = mapBackendPostToPin(
    {
      id: 'p-live',
      author: 'own',
      title: 'what a good night',
      cover: 'https://example.com/cover.jpg',
      content: html,
      category: 'spam',
    },
    'own'
  );
  assert.equal(pin.isLivePost, true);
  assert.deepEqual(pin.galleryImages, [
    'https://example.com/cover.jpg',
    'https://example.com/room1.jpg',
  ]);
  assert.equal(pin.category, 'random');
});

test('mapBackendPostToPin normalizes category, likes, and visualType', () => {
  const pin = mapBackendPostToPin(
    {
      id: 'p1',
      author: 'mara',
      title: 'Table build',
      date: '2026-06-14',
      cover: 'https://example.com/table.jpg',
      excerpt: 'Oak door table',
      likes: 12,
      likedBy: ['own'],
      category: 'Creative',
    },
    'own'
  );
  assert.equal(pin.category, 'creative');
  assert.equal(pin.visualType, 'image');
  assert.equal(pin.likedByMe, true);
  assert.equal(pin.authorId, 'mara');
  assert.equal(normalizeBackendCategory('unknown'), 'random');
});

test('makeDmRoomId sorts usernames deterministically', () => {
  assert.equal(makeDmRoomId('zeta', 'alpha'), 'dm:alpha:zeta');
  assert.equal(makeDmRoomId('alpha', 'zeta'), 'dm:alpha:zeta');
});
