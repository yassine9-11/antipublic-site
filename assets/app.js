        // Latest version via jsDelivr Data API (no GitHub API rate limit). The zip itself is a
        // release asset, so it stays on GitHub; jsDelivr only resolves the version number.
        // shortcut: assumes asset is named Antipublic.v<version>.zip and versions[0] is newest
        async function fetchLatestFromJsdelivr() {
            try {
                const response = await fetch('https://data.jsdelivr.com/v1/packages/gh/yassine9-11/antipublic');
                if (!response.ok) throw new Error(`jsDelivr responded ${response.status}`);
                const data = await response.json();
                const version = data.versions?.[0]?.version?.replace(/^v/, '');
                if (!version) throw new Error('No versions in jsDelivr response');
                document.querySelectorAll('.version-display').forEach(element => {
                    element.textContent = `v${version}`;
                });
                const downloadButton = document.querySelector('.btn-primary[data-download]');
                const directUrl = `https://github.com/yassine9-11/antipublic/releases/download/v${version}/Antipublic.v${version}.zip`;
                if (downloadButton) downloadButton.href = `https://adfoc.us/serve/sitelinks/?id=875207&url=${directUrl}`; // ADFoc expects the target unencoded - encoded bounces to adfoc.us/
            } catch (error) {
                console.error('Error fetching latest version from jsDelivr:', error); // default href (releases/latest) still works
            }
        }

        function animateValue(obj, start, end, duration) {
            let startTimestamp = null;
            const step = (timestamp) => {
                if (!startTimestamp) startTimestamp = timestamp;
                const progress = Math.min((timestamp - startTimestamp) / duration, 1);
                obj.innerHTML = Math.floor(progress * (end - start) + start).toLocaleString();
                if (progress < 1) {
                    window.requestAnimationFrame(step);
                } else {
                    obj.classList.remove('loading-skeleton');
                }
            };
            window.requestAnimationFrame(step);
        }

        async function fetchToolStatistics() {
            try {
                const repoResponse = await fetch('https://api.github.com/repos/yassine9-11/antipublic');
                if (!repoResponse.ok) throw new Error(`GitHub repo responded ${repoResponse.status}`);
                const repoData = await repoResponse.json();
                const releasesResponse = await fetch('https://api.github.com/repos/yassine9-11/antipublic/releases');
                if (!releasesResponse.ok) throw new Error(`GitHub releases responded ${releasesResponse.status}`);
                const releasesData = await releasesResponse.json();
                if (!Array.isArray(releasesData) || typeof repoData.stargazers_count !== 'number') throw new Error('Unexpected GitHub API response');
                const totalDownloads = releasesData.reduce((total, release) => {
                    return total + release.assets.reduce((assetTotal, asset) => {
                        return assetTotal + asset.download_count;
                    }, 0);
                }, 0);
                const downloadsElement = document.getElementById('total-downloads');
                const starsElement = document.getElementById('total-stars');
                animateValue(downloadsElement, 0, totalDownloads, 2000);
                animateValue(starsElement, 0, repoData.stargazers_count, 2000);
            } catch (error) {
                console.error('Error fetching statistics:', error);
                ['total-downloads', 'total-stars'].forEach((id) => {
                    const el = document.getElementById(id);
                    if (el) { el.textContent = '—'; el.classList.remove('loading-skeleton'); }
                });
            }
        }

        // ===================== CUSTOM CORS PROXY =====================
        // Using your own Cloudflare Worker: https://proxy.antipublic.qzz.io
        // No more relying on third-party proxies that go down randomly.
        // =============================================================
        async function fetchRepoViews() {
            const badgeUrl = 'https://hits.sh/github.com/yassine9-11/antipublic.svg?style=for-the-badge&label=VIEWS&extraCount=200';
            const el = document.getElementById('total-views');

            try {
                const response = await fetch(
                    `https://proxy.antipublic.qzz.io/?url=${encodeURIComponent(badgeUrl)}`,
                    { cache: 'no-store', headers: { 'Accept': 'image/svg+xml,*/*' } }
                );

                if (!response.ok) {
                    throw new Error(`Proxy returned ${response.status}`);
                }

                const svgText = await response.text();

                // Defensive: skip empty or non-SVG responses
                if (!svgText || svgText.length < 50 || !svgText.includes('<svg')) {
                    throw new Error('Invalid SVG response');
                }

                // hits.sh embeds the count in aria-label or title like "VIEWS: 1,234"
                const patterns = [
                    /aria-label="[^"]*?:\s*([\d,\.]+)"/i,
                    /<title>[^<]*?:\s*([\d,\.]+)<\/title>/i,
                    />([\d,\.]+)\s*(?:views?|hits?|visits?)<\/text>/i,
                    />([\d,]+)<\/text>/i
                ];

                for (const regex of patterns) {
                    const match = svgText.match(regex);
                    if (match) {
                        const views = parseInt(match[1].replace(/[^\d]/g, ''), 10);
                        if (Number.isFinite(views) && views >= 0) {
                            animateValue(el, 0, views, 2000);
                            return;
                        }
                    }
                }

                throw new Error('Could not parse view count from SVG');

            } catch (error) {
                console.error('fetchRepoViews error:', error.message);
                el.textContent = '—';
                el.classList.remove('loading-skeleton');
            }
        }

        async function fetchDatabaseStats() {
            const el = document.getElementById('total-entries');
            const endpoint = 'https://web.antipublic.qzz.io/database-stats';
            const proxyUrl = `https://proxy.antipublic.qzz.io/?url=${encodeURIComponent(endpoint)}`;
            try {
                const response = await fetch(proxyUrl, { cache: 'no-store' });
                if (!response.ok) throw new Error(`database-stats via proxy responded ${response.status}`);
                const data = await response.json();
                if (typeof data.total_entries !== 'number') throw new Error('Missing total_entries');
                animateValue(el, 0, data.total_entries, 2000);
            } catch (error) {
                console.error('Error fetching database stats via proxy:', error);
                el.textContent = '—';
                el.classList.remove('loading-skeleton');
            }
        }

        document.addEventListener('DOMContentLoaded', () => {
            fetchLatestFromJsdelivr();
            fetchToolStatistics();
            fetchRepoViews();
            fetchDatabaseStats();
        });

        // Pre-download notice: explain that the 5s wait happens on the ADFoc page + where its Continue button is.
        document.addEventListener('DOMContentLoaded', () => {
            const downloadButton = document.querySelector('.btn-primary[data-download]');
            const modal = document.getElementById('dl-notice');
            const continueBtn = document.getElementById('dl-continue');
            const cancelBtn = document.getElementById('dl-cancel');
            if (!downloadButton || !modal || !continueBtn || !cancelBtn) return;
            const closeNotice = () => { modal.hidden = true; };
            downloadButton.addEventListener('click', (event) => {
                event.preventDefault();
                modal.hidden = false;
                modal.querySelector('.dl-notice-card').focus({ preventScroll: true });
            });
            continueBtn.addEventListener('click', () => {
                window.open(downloadButton.href, '_blank', 'noopener');
                closeNotice();
            });
            cancelBtn.addEventListener('click', closeNotice);
            modal.addEventListener('click', (event) => { if (event.target === modal) closeNotice(); });
            document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && !modal.hidden) closeNotice(); });
        });
