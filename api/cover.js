const {
    SPOTIFY_CLIENT_ID,
    SPOTIFY_CLIENT_SECRET,
    SPOTIFY_REFRESH_TOKEN
} = process.env;

async function getAccessToken() {
    const auth = Buffer.from(
        `${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`
    ).toString("base64");

    const res = await fetch("https://accounts.spotify.com/api/token", {
        method: "POST",
        headers: {
            Authorization: `Basic ${auth}`,
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
            grant_type: "refresh_token",
            refresh_token: SPOTIFY_REFRESH_TOKEN
        })
    });

    if (!res.ok) {
        throw new Error("Failed to refresh token");
    }

    return (await res.json()).access_token;
}

export default async function handler(req, res) {
    try {
        const token = await getAccessToken();

        const playing = await fetch(
            "https://api.spotify.com/v1/me/player/currently-playing",
            {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            }
        );

        if (playing.status === 204) {
            return res.status(404).send("Nothing playing");
        }

        if (!playing.ok) {
            throw new Error("Spotify API failed");
        }

        const json = await playing.json();

        const imageUrl = json.item.album.images[0].url;

        const image = await fetch(imageUrl);

        res.setHeader("Content-Type", "image/jpeg");

        // Refresh every few seconds
        res.setHeader(
            "Cache-Control",
            "public, max-age=5, stale-while-revalidate=5"
        );

        image.body.pipe(res);
    } catch (err) {
        console.error(err);
        res.status(500).send("Server Error");
    }
}
