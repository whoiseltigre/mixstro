import { test } from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync, verify } from "node:crypto";
import { artistAlbums, artistSongs, catalogSearch, songOrAlbum } from "./apple-catalog.ts";

const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
const calls: { url: string; auth?: string }[] = [];
const replies: Record<string, unknown> = {};

globalThis.fetch = (async (input: string, init?: { headers?: Record<string, string> }) => {
  const url = String(input);
  calls.push({ url, auth: init?.headers?.Authorization });
  const key = Object.keys(replies).find((k) => url.includes(k));
  return key ? new Response(JSON.stringify(replies[key]), { status: 200 }) : new Response("{}", { status: 404 });
}) as typeof fetch;

function useApple(on: boolean) {
  process.env.APPLE_TEAM_ID = on ? "TEAM123456" : "";
  process.env.APPLE_MUSIC_KEY_ID = on ? "KEY1234567" : "";
  process.env.APPLE_MUSIC_PRIVATE_KEY = on ? (privateKey.export({ type: "pkcs8", format: "pem" }) as string).replace(/\n/g, "\\n") : "";
}

test("artist search uses the Apple Music API with a signed developer token", async () => {
  useApple(true);
  replies["search?types=artists"] = {
    results: { artists: { data: [{ id: "123", type: "artists", attributes: { name: "The Low Tides", genreNames: ["Indie Rock"], url: "https://music.apple.com/us/artist/x/123", artwork: { url: "https://a/{w}x{h}bb.jpg" } } }] } },
  };
  const [a] = await catalogSearch("low tides", "musicArtist");
  assert.equal(a.artistId, 123);
  assert.equal(a.artistName, "The Low Tides");
  assert.equal(a.primaryGenreName, "Indie Rock");
  assert.equal(a.artistImage, "https://a/500x500bb.jpg");
  const call = calls.at(-1)!;
  assert.match(call.url, /^https:\/\/api\.music\.apple\.com\/v1\/catalog\/us\/search\?types=artists/);
  const [h, p, s] = call.auth!.replace("Bearer ", "").split(".");
  assert.deepEqual(JSON.parse(Buffer.from(h, "base64url").toString()), { alg: "ES256", kid: "KEY1234567" });
  assert.equal(JSON.parse(Buffer.from(p, "base64url").toString()).iss, "TEAM123456");
  assert.ok(verify("sha256", Buffer.from(`${h}.${p}`), { key: publicKey, dsaEncoding: "ieee-p1363" }, Buffer.from(s, "base64url")));
});

test("top songs come back in the iTunes shape", async () => {
  useApple(true);
  replies["artists/123/view/top-songs"] = {
    data: [{ id: "9", type: "songs", attributes: { name: "Harbor", artistName: "The Low Tides", albumName: "Tides", url: "https://music.apple.com/us/song/harbor/9", artwork: { url: "https://a/{w}x{h}bb.jpg" }, previews: [{ url: "https://p/9.m4a" }] } }],
  };
  const [s] = await artistSongs(123);
  assert.equal(s.kind, "song");
  assert.equal(s.trackName, "Harbor");
  assert.equal(s.trackViewUrl, "https://music.apple.com/us/song/harbor/9");
  assert.equal(s.artworkUrl100, "https://a/100x100bb.jpg");
  assert.equal(s.previewUrl, "https://p/9.m4a");
});

test("albums follow pages and mark singles", async () => {
  useApple(true);
  replies["artists/123/albums?limit=100"] = { data: [{ id: "1", type: "albums", attributes: { name: "Tides", url: "u1" } }], next: "/v1/catalog/us/artists/123/albums?offset=100" };
  replies["artists/123/albums?offset=100"] = { data: [{ id: "2", type: "albums", attributes: { name: "Harbor", isSingle: true, url: "u2" } }] };
  const list = await artistAlbums(123);
  assert.deepEqual(list.map((a) => a.collectionName), ["Tides", "Harbor - Single"]);
});

test("an album id gives the album then its first previewable song", async () => {
  useApple(true);
  replies["albums/55?include=tracks"] = {
    data: [{ id: "55", type: "albums", attributes: { name: "Tides", artistName: "The Low Tides" }, relationships: { tracks: { data: [{ id: "8", type: "songs", attributes: { name: "Intro" } }, { id: "9", type: "songs", attributes: { name: "Harbor", previews: [{ url: "p9" }] } }] } } }],
  };
  const [head, song] = await songOrAlbum("55");
  assert.equal(head.collectionName, "Tides");
  assert.equal(song.previewUrl, "p9");
});

test("without a key it falls back to the iTunes Search API", async () => {
  useApple(false);
  replies["itunes.apple.com/search"] = { results: [{ wrapperType: "artist", artistId: 7, artistName: "Wilco" }] };
  const [a] = await catalogSearch("wilco", "musicArtist");
  assert.equal(a.artistName, "Wilco");
  assert.match(calls.at(-1)!.url, /^https:\/\/itunes\.apple\.com\/search/);
});
