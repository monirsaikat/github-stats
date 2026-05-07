const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

const niceNumber = (num) => {
    if (num >= 1000000)
        return `${(num / 1000000).toFixed(1).replace(".0", "")}M`;
    if (num >= 1000) return `${(num / 1000).toFixed(1).replace(".0", "")}k`;
    return String(num || 0);
};

const esc = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

async function githubRest(url) {
    const res = await fetch(url, {
        headers: {
            "User-Agent": "GitHub-Stats-SVG",
            Accept: "application/vnd.github+json",
            Authorization: `Bearer ${GITHUB_TOKEN}`,
        },
    });

    return res.json();
}

async function githubGraphQL(query) {
    const res = await fetch("https://api.github.com/graphql", {
        method: "POST",
        headers: {
            "User-Agent": "GitHub-Stats-SVG",
            "Content-Type": "application/json",
            Authorization: `Bearer ${GITHUB_TOKEN}`,
        },
        body: JSON.stringify({ query }),
    });

    return res.json();
}

async function getContributionRange(username, from, to) {
    const query = `
  {
    user(login: "${username}") {
      contributionsCollection(from: "${from}", to: "${to}") {
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              color
            }
          }
        }
      }
    }
  }`;

    const data = await githubGraphQL(query);
    return (
        data?.data?.user?.contributionsCollection?.contributionCalendar || null
    );
}

async function getContributionStats(username, createdAt) {
    let start = new Date(createdAt);
    const end = new Date();

    let totalContributions = 0;
    const allDays = {};

    while (start < end) {
        const from = start.toISOString();

        const next = new Date(start);
        next.setFullYear(next.getFullYear() + 1);

        const toDate = next > end ? end : next;
        const to = toDate.toISOString();

        const calendar = await getContributionRange(username, from, to);

        if (calendar) {
            totalContributions += calendar.totalContributions || 0;

            calendar.weeks.forEach((week) => {
                week.contributionDays.forEach((day) => {
                    allDays[day.date] = {
                        date: day.date,
                        count: day.contributionCount,
                        color: day.color,
                    };
                });
            });
        }

        start = toDate;
    }

    const flat = Object.values(allDays).sort((a, b) =>
        a.date.localeCompare(b.date),
    );

    let maxStreak = 0;
    let tempStreak = 0;
    const monthlyWorkingDays = {};

    flat.forEach((day) => {
        const month = day.date.slice(0, 7);

        monthlyWorkingDays[month] ??= 0;

        if (day.count > 0) {
            tempStreak++;
            monthlyWorkingDays[month]++;
        } else {
            maxStreak = Math.max(maxStreak, tempStreak);
            tempStreak = 0;
        }
    });

    maxStreak = Math.max(maxStreak, tempStreak);

    let currentStreak = 0;

    for (let i = flat.length - 1; i >= 0; i--) {
        if (flat[i].count > 0) currentStreak++;
        else break;
    }

    return {
        currentStreak,
        maxStreak,
        mostWorkingDays: Math.max(0, ...Object.values(monthlyWorkingDays)),
        totalContributions,
        days: flat,
    };
}

exports.handler = async (event) => {
    try {
        const username = (
            event.queryStringParameters?.user || "octocat"
        ).replace(/[^a-zA-Z0-9-]/g, "");

        const user = await githubRest(
            `https://api.github.com/users/${username}`,
        );
        const repos = await githubRest(
            `https://api.github.com/users/${username}/repos?per_page=100&type=owner`,
        );

        if (!user || user.message) {
            return svgResponse(`
        <svg width="1368" height="300" xmlns="http://www.w3.org/2000/svg">
          <rect width="100%" height="100%" fill="#0b111a"/>
          <text x="40" y="90" fill="#f87171" font-size="28" font-family="Arial">GitHub user not found</text>
        </svg>
      `);
        }

        let totalStars = 0;
        const languages = {};

        if (Array.isArray(repos)) {
            repos.forEach((repo) => {
                totalStars += repo.stargazers_count || 0;

                if (repo.language) {
                    languages[repo.language] =
                        (languages[repo.language] || 0) + 1;
                }
            });
        }

        const stats = await getContributionStats(username, user.created_at);

        const days = stats.days.slice(-182);

        let chartSvg = "";
        const cell = 10;
        const gap = 4;
        const startX = 36;
        const startY = 430;

        days.forEach((day, index) => {
            const col = Math.floor(index / 7);
            const row = index % 7;

            const x = startX + col * (cell + gap);
            const y = startY + row * (cell + gap);

            let color = "#1f2937";
            if (day.count > 0 && day.count < 3) color = "#14532d";
            else if (day.count < 6) color = "#16a34a";
            else if (day.count < 10) color = "#22c55e";
            else if (day.count >= 10) color = "#86efac";

            chartSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${color}"/>`;
        });

        const sortedLangs = Object.entries(languages)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
        const totalLangCount =
            Object.values(languages).reduce((a, b) => a + b, 0) || 1;
        const colors = ["#22c55e", "#3b82f6", "#facc15", "#a78bfa", "#fb7185"];

        let langSvg = "";

        sortedLangs.forEach(([lang, count], i) => {
            const percent = Math.round((count / totalLangCount) * 100);
            const barWidth = Math.max(8, Math.round((percent / 100) * 520));
            const y = 430 + i * 34;
            const color = colors[i % colors.length];

            langSvg += `
        <text x="720" y="${y}" fill="#d1d5db" font-size="15" font-family="Arial" font-weight="700">${esc(lang)}</text>
        <text x="1250" y="${y}" fill="#9ca3af" font-size="14" font-family="Arial" text-anchor="end">${percent}%</text>
        <rect x="720" y="${y + 9}" width="540" height="9" rx="5" fill="#1f2937"/>
        <rect x="720" y="${y + 9}" width="${barWidth}" height="9" rx="5" fill="${color}"/>
      `;
        });

        const svg = `
<svg width="1368" height="650" viewBox="0 0 1368 650" fill="none" xmlns="http://www.w3.org/2000/svg">
<style>
.title { fill: #e5e7eb; font: 700 20px Arial, sans-serif; }
.label { fill: #9ca3af; font: 17px Arial, sans-serif; }
.value { font: 800 39px Arial, sans-serif; }
.small { fill: #9ca3af; font: 15px Arial, sans-serif; }
</style>

<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
<stop stop-color="#020617"/>
<stop offset="1" stop-color="#111827"/>
</linearGradient>
<linearGradient id="card" x1="0" y1="0" x2="1" y2="1">
<stop stop-color="#111827"/>
<stop offset="1" stop-color="#0f172a"/>
</linearGradient>
</defs>

<rect width="1368" height="650" fill="url(#bg)"/>

<rect x="1" y="16" width="336" height="120" rx="12" fill="url(#card)" stroke="#263241"/>
<text x="36" y="58" class="title">Followers</text>
<text x="36" y="108" class="value" fill="#4ade80">${niceNumber(user.followers)}</text>
<text x="36" y="126" class="small">Total Followers</text>

<rect x="350" y="16" width="326" height="120" rx="12" fill="url(#card)" stroke="#263241"/>
<text x="388" y="58" class="title">Repositories</text>
<text x="388" y="108" class="value" fill="#60a5fa">${niceNumber(user.public_repos)}</text>
<text x="388" y="126" class="small">Total Repositories</text>

<rect x="688" y="16" width="326" height="120" rx="12" fill="url(#card)" stroke="#263241"/>
<text x="726" y="58" class="title">Stars Received</text>
<text x="726" y="108" class="value" fill="#facc15">${niceNumber(totalStars)}</text>
<text x="726" y="126" class="small">Total Stars Received</text>

<rect x="1026" y="16" width="342" height="120" rx="12" fill="url(#card)" stroke="#263241"/>
<text x="1064" y="58" class="title">Following</text>
<text x="1064" y="108" class="value" fill="#a78bfa">${niceNumber(user.following)}</text>
<text x="1064" y="126" class="small">Total Following</text>

<rect x="1" y="152" width="1367" height="146" rx="12" fill="url(#card)" stroke="#263241"/>

<line x1="342" y1="172" x2="342" y2="278" stroke="#263241"/>
<line x1="684" y1="172" x2="684" y2="278" stroke="#263241"/>
<line x1="1026" y1="172" x2="1026" y2="278" stroke="#263241"/>

<text x="36" y="197" class="title">Current Streak</text>
<text x="36" y="254" class="value" fill="#4ade80">${stats.currentStreak} days</text>
<text x="36" y="280" class="small">Keep it up! Consistency is key.</text>

<text x="378" y="197" class="title">Max Streak</text>
<text x="378" y="254" class="value" fill="#4ade80">${stats.maxStreak} days</text>
<text x="378" y="280" class="small">Your best streak so far.</text>

<text x="720" y="197" class="title">Most Working Days</text>
<text x="720" y="254" class="value" fill="#4ade80">${stats.mostWorkingDays} days</text>
<text x="720" y="280" class="small">In a single month</text>

<text x="1062" y="197" class="title">Total Contributions</text>
<text x="1062" y="254" class="value" fill="#4ade80">${niceNumber(stats.totalContributions)}</text>
<text x="1062" y="280" class="small">All tracked contributions</text>

<rect x="1" y="314" width="672" height="314" rx="12" fill="url(#card)" stroke="#263241"/>
<text x="36" y="360" class="title">Contribution Overview</text>
<text x="36" y="387" class="label">Recent contribution activity</text>
${chartSvg}

<rect x="688" y="314" width="680" height="314" rx="12" fill="url(#card)" stroke="#263241"/>
<text x="720" y="360" class="title">Languages Overview</text>
<text x="720" y="387" class="label">Based on public repository primary languages</text>
${langSvg}
</svg>`;

        return svgResponse(svg);
    } catch (error) {
        return svgResponse(`
      <svg width="1368" height="300" xmlns="http://www.w3.org/2000/svg">
        <rect width="100%" height="100%" fill="#0b111a"/>
        <text x="40" y="90" fill="#f87171" font-size="28" font-family="Arial">Something went wrong</text>
      </svg>
    `);
    }
};

function svgResponse(svg) {
    return {
        statusCode: 200,
        headers: {
            "Content-Type": "image/svg+xml; charset=utf-8",
            "Cache-Control": "public, max-age=1800",
        },
        body: svg,
    };
}
