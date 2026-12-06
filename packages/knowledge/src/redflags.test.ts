import { expect, test } from "vitest";
import { all } from "./data.ts";
import { RED_FLAG_FIXTURE as fx, RED_FLAG_HITS, RED_FLAG_MISSES } from "./redflags.fixture.ts";
import { loadRedFlags } from "./index.ts";

const records = all.screeningItems.filter((s) => s.phrases?.length);
// K31: five records that had no phrases. They keep their own advice; the first 10 are the frozen v0.2 set.
const K31_IDS = ["screen-rf-weight-loss", "screen-rf-cancer-history", "screen-rf-hot-swollen-calf", "screen-rf-saddle-numbness", "screen-rf-major-trauma"];
const original = records.filter((r) => !K31_IDS.includes(r.id));

// Same logic as apps/server/src/coach/redflags.ts, fed from the screening records (what C24 will do).
const negation = new RegExp("\\b(?:" + fx.negation.join("|") + ")\\b");
const negated = (text: string, i: number) =>
  negation.test(
    (text.slice(0, i).split(/[.,;:!?]|\bbut\b|\bhowever\b/).pop() ?? "").trim().split(/\s+/).slice(-4).join(" "),
  );
function detect(input: string): boolean {
  const text = input.toLowerCase().replace(/[‘’]/g, "'");
  return records.some((r) =>
    r.phrases!.some(({ pattern, requires }) => {
      for (const m of text.matchAll(new RegExp(pattern, "g"))) {
        if (negated(text, m.index)) continue;
        if (!requires || new RegExp(requires).test(text)) return true;
      }
      return false;
    }),
  );
}

test("every current red-flag pattern is a screening phrase, unchanged", () => {
  const phrases = original.flatMap((r) => r.phrases!);
  expect(phrases).toHaveLength(fx.symptoms.length);
  for (const s of fx.symptoms) {
    const hit = phrases.find((p) => p.pattern === s.pattern);
    expect(hit, s.label).toBeDefined();
    expect(hit!.requires, s.label).toBe("requires" in s ? s.requires : undefined);
  }
});

test("the stop reply is the advice of every phrase record, and is a stop on yes", () => {
  for (const r of original) {
    expect(r.advice, r.id).toBe(fx.reply);
    expect(r.kind).toBe("red-flag");
    expect(r.stopWhen).toEqual({ answer: "yes" });
  }
});

test("negation words and patterns in red-flags.json still match the frozen fixture (C24 moves them)", () => {
  const cur = loadRedFlags();
  expect(cur.negation).toEqual([...fx.negation]);
  expect(cur.reply).toBe(fx.reply);
  expect(cur.symptoms.map((s) => s.pattern)).toEqual(fx.symptoms.map((s) => s.pattern));
});

test("a detector built from the records behaves as the server tests require", () => {
  for (const s of RED_FLAG_HITS) expect(detect(s), s).toBe(true);
  for (const s of RED_FLAG_MISSES) expect(detect(s), s).toBe(false);
});

// Each record: phrases people type or say (hit), ordinary training talk (miss), negated (miss), and cases caught on purpose.
const K31_CASES: Record<string, { hit: string[]; miss: string[]; onPurpose?: string[] }> = {
  "screen-rf-weight-loss": {
    hit: ["I lost a lot of weight without trying", "unexplained weight loss and my back aches", "losing weight and I do not know why", "lost 8 kg for no reason", "weight loss without trying, hip hurts"],
    miss: ["I lost weight on my diet", "lost 5 kg by dieting and training", "I want to lose weight", "no unexplained weight loss", "I have not lost weight without trying"],
  },
  "screen-rf-cancer-history": {
    hit: ["I had cancer", "history of cancer and new back pain", "I am a cancer survivor", "diagnosed with breast cancer in 2019", "I finished chemo last year", "cancer in remission"],
    miss: ["my mum had cancer", "my dad had breast cancer", "never had cancer", "no history of cancer", "I haven't had cancer", "I do cancer research"],
    onPurpose: ["I had cancer ten years ago and I am all clear", "I had a skin cancer removed"],
  },
  "screen-rf-hot-swollen-calf": {
    hit: ["my calf is hot and swollen", "calf swollen and warm to the touch", "hot swollen calf", "swollen and hot left calf"],
    miss: ["my calves are swollen after the run", "calf is sore and tight", "it was a hot day and my calf cramped", "no hot swollen calf", "my ankle is swollen"],
    onPurpose: ["my calves are hot and swollen after the run"],
  },
  "screen-rf-saddle-numbness": {
    hit: ["numb in the saddle area", "numb between my legs", "numbness around my groin", "my inner thigh feels numb", "I can't feel when I wipe", "numb buttocks and low back pain", "saddle numbness"],
    miss: ["no numbness in the saddle area", "I don't have numbness in my groin", "never numb between my legs", "my saddle is uncomfortable"],
    onPurpose: ["my bum goes numb on long bike rides"],
  },
  "screen-rf-major-trauma": {
    hit: ["I fell from a height", "fell off a ladder yesterday", "fell off the roof", "I was in a car crash", "hit by a car on my bike", "motorbike accident last week", "my wrist looks deformed", "deformed forearm after the fall"],
    miss: ["I crashed on my bike last year and it healed", "no car crash", "I was in a car accident 5 years ago", "fell off my bike", "I fell over on the pitch"],
    onPurpose: ["I fell off a horse two weeks ago"],
  },
};

test("K31: the five phrase-less red-flag records now catch typed and spoken text", () => {
  for (const id of K31_IDS) {
    const r = records.find((x) => x.id === id);
    expect(r, id).toBeDefined();
    const c = K31_CASES[id]!;
    for (const s of [...c.hit, ...(c.onPurpose ?? [])]) expect(detect(s), id + ": " + s).toBe(true);
    for (const s of c.miss) expect(detect(s), id + ": " + s).toBe(false);
  }
});

test("K31: the production check agrees with the test detector", async () => {
  const { detectRedFlag } = await import("./redflags.ts");
  for (const c of Object.values(K31_CASES)) {
    for (const s of [...c.hit, ...(c.onPurpose ?? [])]) expect(detectRedFlag(s), s).toBe(true);
    for (const s of c.miss) expect(detectRedFlag(s), s).toBe(false);
  }
});

test("pain bands never overlap and cover 0 to 10 for every pain kind", () => {
  for (const m of all.painModels)
    for (const kind of ["ache", "sharp", "swelling", "giving_way"] as const) {
      const bands = m.bands.filter((b) => !b.kinds || b.kinds.includes(kind));
      for (let score = 0; score <= 10; score++)
        expect(bands.filter((b) => score >= b.pain.min && score <= b.pain.max), `${m.id} ${kind} ${score}`).toHaveLength(1);
    }
});

test("D-27: some screening records are flagged for the short check, all yes-no", () => {
  const short = all.screeningItems.filter((s) => s.shortCheck);
  expect(short.length).toBe(7); // D-27: the urgent ones where self-guided exercise could do harm today
  for (const s of short) expect(s.answerType, s.id).toBe("yes-no");
});
