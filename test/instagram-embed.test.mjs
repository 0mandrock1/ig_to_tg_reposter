import test from 'node:test';
import assert from 'node:assert/strict';
import { parseProfileEmbed } from '../dist/instagram.js';

const node = (shortcode, type, date, owner = 'example') => ({
  shortcode, __typename: type, taken_at_timestamp: date, owner: { username: owner },
});
const entry = (shortcode_media) => ({ shortcode_media });
const html = (media, username = 'example') => '<script>boot(' + JSON.stringify({
  contextJSON: JSON.stringify({ context: { username, graphql_media: media } }),
}) + ')</script>';

test('embed returns top-level posts newest first, not carousel children', () => {
  const carousel = node('album', 'GraphSidecar', 2);
  carousel.edge_sidecar_to_children = { edges: [{ node: node('child', 'GraphImage', 99) }] };
  const fixture = html([entry(carousel), entry(node('video', 'GraphVideo', 3)), entry(node('photo', 'GraphImage', 1)), entry(node('video', 'GraphVideo', 3))]);
  assert.deepEqual(parseProfileEmbed(fixture, 'EXAMPLE', 2), [
    { ig_id: 'video', permalink: 'https://www.instagram.com/reel/video/' },
    { ig_id: 'album', permalink: 'https://www.instagram.com/p/album/' },
  ]);
});

test('embed rejects wrong profile and empty or malformed payload', () => {
  for (const fixture of [html([entry(node('photo','GraphImage',1))], 'other'), html([]), '<html>login</html>', '<script>{"contextJSON":"invalid"}</script>']) {
    assert.throws(() => parseProfileEmbed(fixture, 'example'), /no valid posts/);
  }
});

test('embed excludes foreign owners, unsupported types, invalid IDs and timestamps', () => {
  const fixture = html([
    entry(node('foreign','GraphImage',10,'other')),
    entry(node('bad/type','GraphImage',10)),
    entry(node('badtime','GraphImage',0)),
    entry(node('unknown','Other',10)),
    entry(node('valid','GraphImage',1)),
  ]);
  assert.deepEqual(parseProfileEmbed(fixture,'example').map(r => r.ig_id), ['valid']);
});
