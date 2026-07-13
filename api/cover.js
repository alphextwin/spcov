const {
  SPOTIFY_CLIENT_ID,
  SPOTIFY_CLIENT_SECRET,
  SPOTIFY_REFRESH_TOKEN,
} = process.env;

async function getAccessToken() {
  const auth = Buffer.from(
    `${SPOTIFY_CLIENT_ID}:${SPOTIFY_CLIENT_SECRET}`
  ).toString("base64");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: SPOTIFY_REFRESH_TOKEN,
    }),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Token refresh failed: ${text}`);
  }

  const { access_token } = await response.json();
  return access_token;
}

export default async function handler(req, res) {
  try {
    const token = await getAccessToken();

    const playingResponse = await fetch(
      "https://api.spotify.com/v1/me/player/currently-playing",
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (playingResponse.status === 204) {
      return res.status(404).send("Nothing is currently playing.");
    }

    if (!playingResponse.ok) {
      const text = await playingResponse.text();
      throw new Error(`Spotify API error: ${text}`);
    }

    const playing = await playingResponse.json();

    if (!playing.item?.album?.images?.length) {
      return res.status(404).send("No album artwork found.");
    }

    const artworkUrl = playing.item.album.images[0].url;

    const artworkResponse = await fetch(artworkUrl);

    if (!artworkResponse.ok) {
      throw new Error("Failed to download album artwork.");
    }

    const imageBuffer = Buffer.from(await artworkResponse.arrayBuffer());

    res.setHeader("Content-Type", "image/jpeg");
    res.setHeader(
      "Cache-Control",
      "public, max-age=5, stale-while-revalidate=5"
    );

    return res.status(200).send(imageBuffer);
  } catch (error) {
    console.error(error);

    return res.status(500).json({
      error: error.message,
    });
  }
}
