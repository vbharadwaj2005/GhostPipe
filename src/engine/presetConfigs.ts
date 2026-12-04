// Preset feed configurations — referenced by source-preset node type.
// Keeping this in engine/ (pure TS, no DOM) so the executor can import it.

export interface PresetConfig {
  url: string;
  type: 'rss' | 'json';
  label: string;
  arrayPath?: string;
  mapping?: Record<string, string>;
}

export const PRESET_CONFIGS: Record<string, PresetConfig> = {
  'hacker-news-top': {
    url: 'https://hnrss.org/frontpage',
    type: 'rss',
    label: 'Hacker News Top',
  },
  'arxiv-cs-ai': {
    url: 'https://rss.arxiv.org/rss/cs.AI',
    type: 'rss',
    label: 'ArXiv cs.AI',
  },
  'github-releases-vite': {
    url: 'https://github.com/vitejs/vite/releases.atom',
    type: 'rss',
    label: 'GitHub Releases: Vite',
  },
  'github-releases-react': {
    url: 'https://github.com/facebook/react/releases.atom',
    type: 'rss',
    label: 'GitHub Releases: React',
  },
  'github-issues-vite': {
    url: 'https://api.github.com/repos/vitejs/vite/issues?state=open&per_page=30',
    type: 'json',
    label: 'GitHub Issues: Vite (Live)',
    arrayPath: '',
    mapping: {
      id: 'id',
      title: 'title',
      link: 'html_url',
      description: 'body',
      pubDate: 'created_at',
      author: 'user.login',
    },
  },
  'open-meteo-weather': {
    // Open-Meteo current weather JSON for a default location (London)
    url: 'https://api.open-meteo.com/v1/forecast?latitude=51.5074&longitude=-0.1278&current_weather=true&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=Europe%2FLondon&forecast_days=7',
    type: 'json',
    label: 'Open-Meteo Weather',
    arrayPath: 'daily.time',
  },
};
