// Frozen copy of the red-flag behaviour as of v0.2 (apps/server/src/coach/redflags.ts + data/safety/red-flags.json).
// Edited only to ADD patterns, never to loosen or remove one. K27 test: the screening records must contain all of it.
export const RED_FLAG_FIXTURE = {
  "reply": "Please stop training and get this checked by a doctor or physiotherapist before doing anything else. What you describe can be a red flag, and I can't assess it safely in a chat. If it is severe or getting worse (chest pain, fainting, trouble breathing, a limb going numb), seek urgent medical help now.",
  "negation": [
    "no",
    "not",
    "never",
    "without",
    "nor",
    "denies",
    "deny",
    "don't",
    "doesn't",
    "didn't",
    "haven't",
    "hasn't",
    "hadn't",
    "zero",
    "free of"
  ],
  "symptoms": [
    {
      "label": "chest pain",
      "pattern": "\\bchest (?:pain|pains|pressure|tightness|discomfort)\\b"
    },
    {
      "label": "fainting",
      "pattern": "\\b(?:faint(?:ed|ing|s)?|pass(?:ed|ing)? out|black(?:ed|ing)? out|collaps(?:e|ed|ing))\\b"
    },
    {
      "label": "severe shortness of breath",
      "pattern": "\\b(?:severe|sudden|extreme) (?:shortness of breath|breathlessness)\\b|\\b(?:can't|cannot|struggling to) breathe\\b"
    },
    {
      "label": "sudden severe headache",
      "pattern": "\\bsudden(?:ly)? (?:severe |terrible |worst )?headache\\b|\\bworst headache\\b"
    },
    {
      "label": "spreading numbness",
      "pattern": "\\b(?:numb(?:ness)?|tingling|pins and needles)\\b",
      "requires": "\\b(?:spread(?:s|ing)?|down|both|legs?|arms?|limb|foot|feet|hands?|face|groin|saddle|getting worse|worsening)\\b"
    },
    {
      "label": "loss of bladder or bowel control",
      "pattern": "\\b(?:loss of|lost|losing) (?:bladder|bowel)|\\b(?:can't|cannot) (?:control|hold) (?:my )?(?:bladder|bowel)"
    },
    {
      "label": "night pain",
      "pattern": "\\bnight pain\\b|\\bpain (?:at|during|through|all) (?:the )?night\\b|\\bpain at rest\\b|\\b(?:wakes?|woke|waking|keeps?|kept) me (?:up|awake)[^.!?]{0,40}\\bpain\\b|\\bpain[^.!?]{0,40}\\b(?:wakes?|woke|waking) me\\b"
    },
    {
      "label": "sudden swelling",
      "pattern": "\\b(?:sudden(?:ly)?|rapid(?:ly)?|quick(?:ly)?|overnight|immediately)\\b[^.!?]{0,30}\\b(?:swell\\w*|swollen)\\b|\\b(?:swell\\w*|swollen)\\b[^.!?]{0,30}\\b(?:suddenly|overnight|out of nowhere|rapidly|very quickly)\\b"
    },
    {
      "label": "cannot bear weight",
      "pattern": "\\b(?:can't|cannot|can not|unable to|couldn't|not able to) (?:bear|put|take|stand on|walk on)\\b[^.!?]{0,15}\\b(?:weight|it|leg|foot)\\b|\\bunable to walk\\b|\\b(?:can't|cannot) walk\\b"
    },
    {
      "label": "fever with joint pain",
      "pattern": "\\b(?:fever|feverish|high temperature)\\b",
      "requires": "\\b(?:joint|knee|ankle|hip|shoulder|elbow|wrist|pain|hurts?|ache)\\b"
    }
  ]
} as const;

/** Sentences from the server tests: the first group must trigger, the second must not. */
export const RED_FLAG_HITS = [
  "I have chest pain when I run",
  "I fainted after my set",
  "felt like I'd pass out",
  "numbness spreading down my leg",
  "tingling in both feet",
  "my knee pain wakes me up at night",
  "night pain in my shin",
  "my ankle swelled up suddenly",
  "sudden swelling in the knee",
  "I can't bear weight on my foot",
  "I cannot put weight on it",
  "unable to walk since the fall",
  "I have a fever and my joints hurt",
  "knee pain and a high temperature",
  "I've lost bladder control",
  "sudden severe headache",
  "no chest pain, but I fainted",
];
export const RED_FLAG_MISSES = [
  "no chest pain, just sore quads",
  "I did not faint, just tired",
  "without any numbness or tingling in my leg",
  "I never get night pain",
  "no fever, knee pain is mild",
  "knee hurts but no swelling overnight",
  "what should I eat after a run?",
  "how do I progress squats with a sore knee?",
];
