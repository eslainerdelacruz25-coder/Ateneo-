import { useState } from 'react';

const COVER_THEMES = [
  { bg: '#322016', accent: '#d6bc93' },
  { bg: '#4d311f', accent: '#dfc49c' },
  { bg: '#653f25', accent: '#e6cba3' },
  { bg: '#5a3023', accent: '#debda0' },
  { bg: '#422e22', accent: '#d3b892' },
];

function pickCoverTheme(seedText = '') {
  let hash = 0;
  for (let i = 0; i < seedText.length; i += 1) {
    hash = (hash * 31 + seedText.charCodeAt(i)) % 10000;
  }
  return COVER_THEMES[Math.abs(hash) % COVER_THEMES.length];
}

export function BookCover({ title, author, coverUrl, size = 'md' }) {
  const [failedUrl, setFailedUrl] = useState('');
  const showImage = Boolean(coverUrl && failedUrl !== coverUrl);
  const theme = pickCoverTheme(`${title}-${author}`);

  if (showImage) {
    return (
      <div className={`book-cover book-cover--${size}`}>
        <img
          src={coverUrl}
          alt={`Portada de ${title}`}
          loading="lazy"
          onLoad={(e) => {
            if (e.currentTarget.naturalWidth < 10 || e.currentTarget.naturalHeight < 10) {
              setFailedUrl(coverUrl);
            }
          }}
          onError={() => setFailedUrl(coverUrl)}
        />
      </div>
    );
  }

  return (
    <div
      className={`book-cover book-cover--${size} book-cover--generated`}
      style={{ backgroundColor: theme.bg, '--cover-accent': theme.accent }}
      aria-hidden="true"
    >
      <span className="book-cover__spine" />
      <span className="book-cover__title">{title}</span>
      {size !== 'sm' && <span className="book-cover__author">{author}</span>}
    </div>
  );
}
