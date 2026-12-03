"""Save my pull requests to other people's repositories as JSON for the site.

Runs inside the GitHub Action in .github/workflows/deploy.yml, next to
fetch_contributions.py. It asks GitHub's REST API for every pull request I opened
outside my own account, keeps the merged and the still-open ones (closed without a
merge are left out), and downloads each organisation's avatar so the page never
loads images from another server.

Usage: python scripts/fetch_prs.py <login> <output json> <avatar folder>
Uses GITHUB_TOKEN when set (higher rate limit); works without it for public data.
"""
import json
import os
import sys
import urllib.parse
import urllib.request

API = "https://api.github.com"


def get(url, token, raw=False):
    headers = {"Accept": "application/vnd.github+json", "User-Agent": "portfolio-site-build"}
    if token:
        headers["Authorization"] = "Bearer " + token
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as response:
        return response.read() if raw else json.load(response)


def collect(login, token):
    query = urllib.parse.quote(f"author:{login} type:pr -user:{login}")
    items, page = [], 1
    while True:
        found = get(f"{API}/search/issues?q={query}&per_page=100&page={page}", token)
        items += found["items"]
        if len(items) >= found["total_count"] or not found["items"]:
            break
        page += 1
    prs = []
    for item in items:
        repo = item["repository_url"].split("/repos/", 1)[1]
        detail = get(f"{API}/repos/{repo}/pulls/{item['number']}", token)
        if detail["state"] == "closed" and not detail.get("merged_at"):
            continue  # closed without a merge: not shown
        prs.append({
            "repo": repo,
            "owner": repo.split("/")[0],
            "number": detail["number"],
            "title": detail["title"],
            "url": detail["html_url"],
            "state": "merged" if detail.get("merged_at") else "open",
            "date": (detail.get("merged_at") or detail["created_at"])[:10],
            "additions": detail["additions"],
            "deletions": detail["deletions"],
        })
    prs.sort(key=lambda pr: pr["date"], reverse=True)
    return prs


def save_avatars(prs, folder, token):
    os.makedirs(folder, exist_ok=True)
    for owner in sorted({pr["owner"] for pr in prs}):
        path = os.path.join(folder, owner.lower() + ".png")
        try:
            data = get(f"https://github.com/{owner}.png?size=64", token=None, raw=True)
            with open(path, "wb") as out:
                out.write(data)
        except OSError as error:  # a missing avatar only means a plain square on the page
            print(f"avatar for {owner} not saved: {error}", file=sys.stderr)


def main():
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    login, output, folder = sys.argv[1:]
    token = os.environ.get("GITHUB_TOKEN", "")
    prs = collect(login, token)
    save_avatars(prs, folder, token)
    os.makedirs(os.path.dirname(output) or ".", exist_ok=True)
    with open(output, "w") as out:
        json.dump({"login": login, "prs": prs}, out, indent=1)
    merged = sum(pr["state"] == "merged" for pr in prs)
    print(f"{merged} merged and {len(prs) - merged} open pull requests saved to {output}")


if __name__ == "__main__":
    main()
