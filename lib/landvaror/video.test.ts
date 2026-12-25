import { describe, expect, it } from "vitest";
import { forstaVideo } from "./video";

const ID = "aaaaaa_0123456789abcdef0123456789abcdef";
const fil = (h: number, b: number, over: Record<string, unknown> = {}) => ({ url: `https://video.wixstatic.com/video/${ID}/${h}p/mp4/file.mp4`, format: "mp4", width: b, height: h, durationInMilliseconds: 17840, private: false, ...over });
const post = (over: Record<string, unknown> = {}) => ({
  id: ID,
  video: {
    id: ID,
    resolutions: [fil(1080, 1920), fil(480, 854), fil(720, 1280), { url: "https://files.wix.com/hls", format: "hls", width: 0, height: 0 }],
    posters: [0, 1, 2].map((n) => ({ url: `https://static.wixstatic.com/media/${ID}f00${n}.jpg` })),
    ...over,
  },
});

describe("forstaVideo", () => {
  it("är den första spelbara filmen, med filerna i storleksordning och den andra stillbilden", () => {
    expect(forstaVideo([{ id: "bild" }, post()])).toEqual({
      id: ID, b: 1920, h: 1080, sek: 18, bild: `${ID}f001.jpg`,
      filer: [480, 720, 1080].map((h) => ({ url: fil(h, 1).url, b: { 480: 854, 720: 1280, 1080: 1920 }[h], h })),
    });
  });
  it("är tom utan film, och för en film på en främmande adress eller som är privat", () => {
    for (const p of [undefined, [], [{ id: "bild" }], [post({ resolutions: [] })], [post({ resolutions: [fil(720, 1280, { private: true })] })], [post({ resolutions: [fil(720, 1280, { url: "https://annan.example/f.mp4" })] })]])
      expect(forstaVideo(p)).toBeUndefined();
  });
  it("tar inte med en stillbild från en främmande adress", () => {
    expect(forstaVideo([post({ posters: [{ url: "https://annan.example/x.jpg" }] })])).not.toHaveProperty("bild");
  });
});
