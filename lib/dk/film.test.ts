import { test } from "node:test";
import assert from "node:assert/strict";
import { laengdeOrd, tilFilm } from "./film.ts";

const FIL = "https://video.wixstatic.com/video/x_film/720p/mp4/file.mp4";
const film = { id: "x_film", b: 1280, h: 720, sek: 18, bild: "x_filmf001.jpg", filer: [{ url: FIL, b: 1280, h: 720 }] };

test("en hel film læses, som den er", () => {
  assert.deepEqual(tilFilm(film), film);
  assert.deepEqual(tilFilm({ ...film, bild: undefined, sek: undefined }), { id: "x_film", b: 1280, h: 720, sek: 0, filer: film.filer });
});

test("☠️ en film med fejl bliver ingen film, i stedet for at vælte siden", () => {
  for (const f of [undefined, null, "x", {}, { ...film, id: "" }, { ...film, b: 0 }, { ...film, filer: [] }, { ...film, filer: "x" }, { ...film, filer: [{ url: "https://andet.example/f.mp4", b: 1, h: 1 }] }, { ...film, filer: [{ url: FIL, b: "1", h: 1 }] }])
    assert.equal(tilFilm(f), undefined, JSON.stringify(f));
});

test("længden læses op på dansk", () => {
  assert.equal(laengdeOrd(1), "1 sekund");
  assert.equal(laengdeOrd(27), "27 sekunder");
  assert.equal(laengdeOrd(60), "1 minut");
  assert.equal(laengdeOrd(125), "2 minutter og 5 sekunder");
  assert.equal(laengdeOrd(0), "");
});
