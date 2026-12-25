import { useEffect, useState } from "react";

async function fetchJson(url: string) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Request to ${url} failed with ${res.status}`);
  return res;
}

export async function fetchHomeStats() {
  const [repoRes, releasesRes, downloadsRes] = await Promise.all([
    fetchJson("https://api.github.com/repos/uanela/arkos"),
    fetchJson("https://api.github.com/repos/uanela/arkos/releases/latest"),
    fetchJson("https://api.npmjs.org/downloads/point/last-month/arkos"),
  ]);

  const repo = await repoRes.json();
  const release = await releasesRes.json();
  const downloads = await downloadsRes.json();

  const stars = (repo.stargazers_count as number).toLocaleString();

  const releaseDate = new Date(release.published_at as string);
  const latestRelease = `${releaseDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  })} / ${(release.tag_name as string).replace(/^v/, "")}`;

  const monthlyDownloads = (downloads.downloads as number).toLocaleString();

  return { stars, latestRelease, monthlyDownloads };
}

export async function fetchShowcaseStats() {
  const [repoRes, commitsRes, releasesRes] = await Promise.all([
    fetchJson("https://api.github.com/repos/uanela/arkos"),
    fetchJson("https://api.github.com/repos/uanela/arkos/commits?per_page=1"),
    fetchJson("https://api.github.com/repos/uanela/arkos/releases/latest"),
  ]);

  const repo = await repoRes.json();
  const commitsLink = commitsRes.headers.get("link") ?? "";
  const releases = await releasesRes.json();

  const match = commitsLink.match(/page=(\d+)>; rel="last"/);
  const commits: number | string = match ? parseInt(match[1]) : "100+";

  return {
    stars: repo.stargazers_count as number,
    forks: repo.forks_count as number,
    version: releases.tag_name as string,
    commits,
  };
}

/**
 * Starts from the prerendered stats and refetches them in the browser on every
 * visit, so the page never shows the values frozen at build time.
 */
export function useLiveStats<T>(initial: T, fetcher: () => Promise<T>): T {
  const [stats, setStats] = useState(initial);

  useEffect(() => {
    let cancelled = false;

    fetcher()
      .then((fresh) => {
        if (!cancelled) setStats(fresh);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  return stats;
}
