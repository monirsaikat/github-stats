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

const THEMES = {
    "github-dark": {
        name: "GitHub Dark",
        bg0: "#0d1117",
        bg1: "#010409",
        card0: "#0d1117",
        card1: "#161b22",
        border: "#30363d",
        text: "#e6edf3",
        muted: "#8b949e",
        empty: "#161b22",
        levels: ["#0e4429", "#006d32", "#26a641", "#39d353"],
        accents: ["#39d353", "#58a6ff", "#d29922", "#bc8cff", "#ff7b72"],
    },
    "github-light": {
        name: "GitHub Light",
        bg0: "#ffffff",
        bg1: "#f6f8fa",
        card0: "#ffffff",
        card1: "#f6f8fa",
        border: "#d0d7de",
        text: "#24292f",
        muted: "#57606a",
        empty: "#ebedf0",
        levels: ["#9be9a8", "#40c463", "#30a14e", "#216e39"],
        accents: ["#2da44e", "#0969da", "#bf8700", "#8250df", "#cf222e"],
    },
    forest: {
        name: "Forest",
        bg0: "#06130d",
        bg1: "#0c1f16",
        card0: "#0a1a12",
        card1: "#10261a",
        border: "#224332",
        text: "#e4f7ec",
        muted: "#95b8a5",
        empty: "#13251b",
        levels: ["#164b2f", "#238447", "#35b765", "#86efac"],
        accents: ["#4ade80", "#67e8f9", "#fbbf24", "#c084fc", "#fb7185"],
    },
    ocean: {
        name: "Ocean",
        bg0: "#07111f",
        bg1: "#0b1b30",
        card0: "#0a1627",
        card1: "#10233d",
        border: "#27476f",
        text: "#e0f2fe",
        muted: "#93a9c4",
        empty: "#142235",
        levels: ["#0c4a6e", "#0369a1", "#0ea5e9", "#7dd3fc"],
        accents: ["#38bdf8", "#22c55e", "#facc15", "#a78bfa", "#fb7185"],
    },
    sunset: {
        name: "Sunset",
        bg0: "#160b12",
        bg1: "#251016",
        card0: "#1b1017",
        card1: "#2a1418",
        border: "#523038",
        text: "#fff1f2",
        muted: "#d8a2a9",
        empty: "#281820",
        levels: ["#7f1d1d", "#dc2626", "#f97316", "#fbbf24"],
        accents: ["#fb923c", "#f43f5e", "#facc15", "#60a5fa", "#a78bfa"],
    },
};

const normalizeTheme = (value) =>
    THEMES[String(value || "").toLowerCase()]
        ? String(value).toLowerCase()
        : "github-dark";

const dateKey = (date) => date.toISOString().slice(0, 10);

const addDays = (date, days) => {
    const next = new Date(date);
    next.setUTCDate(next.getUTCDate() + days);
    return next;
};

const levelColor = {
    FIRST_QUARTILE: 0,
    SECOND_QUARTILE: 1,
    THIRD_QUARTILE: 2,
    FOURTH_QUARTILE: 3,
};

const colorForDay = (day, theme) => {
    const count = day?.count || 0;
    if (count <= 0) return theme.empty;

    const levelIndex = levelColor[day?.level];
    if (levelIndex !== undefined) return theme.levels[levelIndex];

    if (count < 3) return theme.levels[0];
    if (count < 6) return theme.levels[1];
    if (count < 10) return theme.levels[2];
    return theme.levels[3];
};

function buildContributionCalendar(days, theme) {
    const byDate = new Map(days.map((day) => [day.date, day]));
    const today = new Date();
    const end = new Date(
        Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()),
    );
    const firstVisible = addDays(end, -364);
    const gridStart = addDays(firstVisible, -firstVisible.getUTCDay());
    const weekCount = Math.ceil((end - gridStart) / 604800000) + 1;

    const cell = 8;
    const gap = 3;
    const step = cell + gap;
    const startX = 84;
    const startY = 443;
    const monthNames = [
        "Jan",
        "Feb",
        "Mar",
        "Apr",
        "May",
        "Jun",
        "Jul",
        "Aug",
        "Sep",
        "Oct",
        "Nov",
        "Dec",
    ];

    let svg = "";
    let lastMonth = -1;
    let totalLastYear = 0;

    for (let col = 0; col < weekCount; col++) {
        if (col === 0) {
            lastMonth = firstVisible.getUTCMonth();
            svg += `<text x="${startX}" y="430" class="tiny">${monthNames[lastMonth]}</text>`;
        }

        for (let row = 0; row < 7; row++) {
            const current = addDays(gridStart, col * 7 + row);
            if (current > end) continue;

            const key = dateKey(current);
            const day = byDate.get(key);
            const count = day?.count || 0;
            const inRange = current >= firstVisible;
            const color = inRange ? colorForDay(day, theme) : theme.empty;
            const opacity = inRange ? "1" : "0";
            const x = startX + col * step;
            const y = startY + row * step;

            if (inRange) totalLastYear += count;

            svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${color}" opacity="${opacity}"><title>${key}: ${count} contribution${count === 1 ? "" : "s"}</title></rect>`;
        }

        const weekDate = addDays(gridStart, col * 7);
        for (let row = 0; row < 7; row++) {
            const current = addDays(weekDate, row);
            if (
                current >= firstVisible &&
                current <= end &&
                current.getUTCDate() === 1 &&
                current.getUTCMonth() !== lastMonth
            ) {
                lastMonth = current.getUTCMonth();
                svg += `<text x="${startX + col * step}" y="430" class="tiny">${monthNames[lastMonth]}</text>`;
                break;
            }
        }
    }

    svg += `
<text x="36" y="466" class="tiny" text-anchor="start">Mon</text>
<text x="36" y="492" class="tiny" text-anchor="start">Wed</text>
<text x="36" y="518" class="tiny" text-anchor="start">Fri</text>
<text x="84" y="560" class="tiny">Less</text>
<rect x="122" y="552" width="8" height="8" rx="2" fill="${theme.empty}"/>
<rect x="136" y="552" width="8" height="8" rx="2" fill="${theme.levels[0]}"/>
<rect x="150" y="552" width="8" height="8" rx="2" fill="${theme.levels[1]}"/>
<rect x="164" y="552" width="8" height="8" rx="2" fill="${theme.levels[2]}"/>
<rect x="178" y="552" width="8" height="8" rx="2" fill="${theme.levels[3]}"/>
<text x="196" y="560" class="tiny">More</text>`;

    return { svg, totalLastYear };
}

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
              contributionLevel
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
                        level: day.contributionLevel,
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
        const theme = THEMES[normalizeTheme(event.queryStringParameters?.theme)];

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
        const calendar = buildContributionCalendar(stats.days, theme);

        const sortedLangs = Object.entries(languages)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5);
        const totalLangCount =
            Object.values(languages).reduce((a, b) => a + b, 0) || 1;
        const colors = theme.accents;

        let langSvg = "";

        sortedLangs.forEach(([lang, count], i) => {
            const percent = Math.round((count / totalLangCount) * 100);
            const barWidth = Math.max(8, Math.round((percent / 100) * 520));
            const y = 430 + i * 34;
            const color = colors[i % colors.length];

            langSvg += `
        <text x="720" y="${y}" fill="${theme.text}" font-size="15" font-family="Arial" font-weight="700">${esc(lang)}</text>
        <text x="1250" y="${y}" fill="${theme.muted}" font-size="14" font-family="Arial" text-anchor="end">${percent}%</text>
        <rect x="720" y="${y + 9}" width="540" height="9" rx="5" fill="${theme.empty}"/>
        <rect x="720" y="${y + 9}" width="${barWidth}" height="9" rx="5" fill="${color}"/>
      `;
        });

        const svg = `
<svg width="1368" height="650" viewBox="0 0 1368 650" fill="none" xmlns="http://www.w3.org/2000/svg">
<style>
.title { fill: ${theme.text}; font: 700 20px Arial, sans-serif; }
.label { fill: ${theme.muted}; font: 17px Arial, sans-serif; }
.value { font: 800 39px Arial, sans-serif; }
.small { fill: ${theme.muted}; font: 15px Arial, sans-serif; }
.tiny { fill: ${theme.muted}; font: 12px Arial, sans-serif; }
</style>

<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
<stop stop-color="${theme.bg0}"/>
<stop offset="1" stop-color="${theme.bg1}"/>
</linearGradient>
<linearGradient id="card" x1="0" y1="0" x2="1" y2="1">
<stop stop-color="${theme.card0}"/>
<stop offset="1" stop-color="${theme.card1}"/>
</linearGradient>
</defs>

<rect width="1368" height="650" fill="url(#bg)"/>

<rect x="1" y="16" width="336" height="120" rx="12" fill="url(#card)" stroke="${theme.border}"/>
<text x="36" y="58" class="title">Followers</text>
<text x="36" y="108" class="value" fill="${theme.accents[0]}">${niceNumber(user.followers)}</text>
<text x="36" y="126" class="small">Total Followers</text>

<rect x="350" y="16" width="326" height="120" rx="12" fill="url(#card)" stroke="${theme.border}"/>
<text x="388" y="58" class="title">Repositories</text>
<text x="388" y="108" class="value" fill="${theme.accents[1]}">${niceNumber(user.public_repos)}</text>
<text x="388" y="126" class="small">Total Repositories</text>

<rect x="688" y="16" width="326" height="120" rx="12" fill="url(#card)" stroke="${theme.border}"/>
<text x="726" y="58" class="title">Stars Received</text>
<text x="726" y="108" class="value" fill="${theme.accents[2]}">${niceNumber(totalStars)}</text>
<text x="726" y="126" class="small">Total Stars Received</text>

<rect x="1026" y="16" width="342" height="120" rx="12" fill="url(#card)" stroke="${theme.border}"/>
<text x="1064" y="58" class="title">Following</text>
<text x="1064" y="108" class="value" fill="${theme.accents[3]}">${niceNumber(user.following)}</text>
<text x="1064" y="126" class="small">Total Following</text>

<rect x="1" y="152" width="1367" height="146" rx="12" fill="url(#card)" stroke="${theme.border}"/>

<line x1="342" y1="172" x2="342" y2="278" stroke="${theme.border}"/>
<line x1="684" y1="172" x2="684" y2="278" stroke="${theme.border}"/>
<line x1="1026" y1="172" x2="1026" y2="278" stroke="${theme.border}"/>

<text x="36" y="197" class="title">Current Streak</text>
<text x="36" y="254" class="value" fill="${theme.accents[0]}">${stats.currentStreak} days</text>
<text x="36" y="280" class="small">Keep it up! Consistency is key.</text>

<text x="378" y="197" class="title">Max Streak</text>
<text x="378" y="254" class="value" fill="${theme.accents[0]}">${stats.maxStreak} days</text>
<text x="378" y="280" class="small">Your best streak so far.</text>

<text x="720" y="197" class="title">Most Working Days</text>
<text x="720" y="254" class="value" fill="${theme.accents[0]}">${stats.mostWorkingDays} days</text>
<text x="720" y="280" class="small">In a single month</text>

<text x="1062" y="197" class="title">Total Contributions</text>
<text x="1062" y="254" class="value" fill="${theme.accents[0]}">${niceNumber(stats.totalContributions)}</text>
<text x="1062" y="280" class="small">All tracked contributions</text>

<rect x="1" y="314" width="672" height="314" rx="12" fill="url(#card)" stroke="${theme.border}"/>
<text x="36" y="360" class="title">Contribution Overview</text>
<text x="36" y="387" class="label">${niceNumber(calendar.totalLastYear)} contributions in the last year</text>
${calendar.svg}

<rect x="688" y="314" width="680" height="314" rx="12" fill="url(#card)" stroke="${theme.border}"/>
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
