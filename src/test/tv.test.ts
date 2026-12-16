import { describe, expect, it } from "vitest";
import { cleanHttpsUrl, parseTeams, parseYoutubeId, playerErrorMessage } from "@/lib/tv";

describe("FREE GAIN TV — liens et titres", () => {
  it("reconnaît les formes courantes de liens YouTube", () => {
    expect(parseYoutubeId("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYoutubeId("https://youtu.be/dQw4w9WgXcQ?t=5")).toBe("dQw4w9WgXcQ");
    expect(parseYoutubeId("https://www.youtube.com/live/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYoutubeId("https://www.youtube.com/embed/dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
    expect(parseYoutubeId("dQw4w9WgXcQ")).toBe("dQw4w9WgXcQ");
  });
  it("refuse tout ce qui n'est pas une vidéo YouTube sûre", () => {
    expect(parseYoutubeId("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseYoutubeId("javascript:alert(1)")).toBeNull();
    expect(parseYoutubeId("https://www.youtube.com/watch?v=court")).toBeNull();
    expect(parseYoutubeId("https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseYoutubeId("")).toBeNull();
  });
  it("n'accepte que des logos en https", () => {
    expect(cleanHttpsUrl("https://exemple.com/a.png")).toBe("https://exemple.com/a.png");
    expect(cleanHttpsUrl("http://exemple.com/a.png")).toBeNull();
    expect(cleanHttpsUrl("data:text/html,x")).toBeNull();
    expect(cleanHttpsUrl("  ")).toBeNull();
  });
  it("extrait deux équipes seulement si le titre est un match", () => {
    expect(parseTeams("Real Madrid vs Barcelona")).toEqual({ home: "Real Madrid", away: "Barcelona" });
    expect(parseTeams("Senegal v Egypt | Africa Cup of Nations")).toEqual({ home: "Senegal", away: "Egypt" });
    expect(parseTeams("Conférence de presse après le match")).toBeNull();
    expect(parseTeams("Highlights du week-end")).toBeNull();
  });
  it("donne un message clair pour chaque erreur du lecteur", () => {
    expect(playerErrorMessage(101)).toContain("n'autorise pas");
    expect(playerErrorMessage(150)).toBe(playerErrorMessage(101));
    expect(playerErrorMessage(100)).toContain("indisponible");
  });
});
