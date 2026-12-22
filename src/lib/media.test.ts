import {describe, expect, it} from 'vitest';
import {videoEmbedSource} from './media';

describe('videoEmbedSource', () => {
  it('embeds YouTube links through the privacy-enhanced player', () => {
    const expected = {kind: 'iframe', src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ'};
    expect(videoEmbedSource('https://youtu.be/dQw4w9WgXcQ')).toEqual(expected);
    expect(videoEmbedSource('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s')).toEqual(expected);
    expect(videoEmbedSource('https://m.youtube.com/shorts/dQw4w9WgXcQ')).toEqual(expected);
    expect(videoEmbedSource('https://www.youtube.com/embed/dQw4w9WgXcQ')).toEqual(expected);
  });

  it('embeds Vimeo links and direct video files', () => {
    expect(videoEmbedSource('https://vimeo.com/123456789')).toEqual({
      kind: 'iframe',
      src: 'https://player.vimeo.com/video/123456789',
    });
    expect(videoEmbedSource('https://cdn.example.test/demo.mp4')).toEqual({
      kind: 'video',
      src: 'https://cdn.example.test/demo.mp4',
    });
  });

  it('leaves other or unsafe URLs as plain links (no embed)', () => {
    expect(videoEmbedSource('')).toBeNull();
    expect(videoEmbedSource('javascript:alert(1)')).toBeNull();
    expect(videoEmbedSource('https://example.test/page')).toBeNull();
    expect(videoEmbedSource('https://www.youtube.com/watch?v=<script>')).toBeNull();
    expect(videoEmbedSource('https://youtu.be/abc')).toBeNull();
    expect(videoEmbedSource('https://evil.test/youtube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
  });
});
