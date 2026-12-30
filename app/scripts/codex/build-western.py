#!/usr/bin/env python3
"""
Builds src/lib/codex/western-data.json: the Western Sign Codex (the twelve
Western signs), laid out like the Animal Codex.

    python3 scripts/codex/build-western.py

INTERNAL NOTE (never shown in the app): western-source.txt is the text of the
owner's uploaded "Western signs" PDF, the final part of the same material as
source.txt. Every bullet is carried over verbatim through the same clean-up and
neutralising rules as build-codex.py (shared below). Only the chat framing
(the "Here is…" intros and the "…is up next" / "Would you like…" teasers) is
dropped. The build asserts that the source is never named, and it checks that
every 5-word run of every chapter survives.
"""
import json
import re
import unicodedata
from pathlib import Path

HERE = Path(__file__).resolve().parent
SRC = HERE / "western-source.txt"
OUT = HERE.parent.parent / "src" / "lib" / "codex" / "western-data.json"

# Reuse build-codex.py's clean-up, neutralising and section splitting.
_head = (HERE / "build-codex.py").read_text(encoding="utf-8").split("B = locate()")[0]
ns: dict = {"__file__": str(HERE / "build-codex.py"), "__name__": "codex_shared"}
exec(compile(_head, "build-codex.py", "exec"), ns)

raw = unicodedata.normalize("NFKC", SRC.read_text(encoding="utf-8")).replace("\u200b", "")
raw = re.sub(r"\n*=====PAGE=====\n*", "\n", raw)
LINES = raw.split("\n")
ns["LINES"] = LINES
split_sections = ns["split_sections"]
neutralise = ns["neutralise"]
clean_inline = ns["clean_inline"]

SIGNS = ["Aries", "Taurus", "Gemini", "Cancer", "Leo", "Virgo", "Libra", "Scorpio", "Sagittarius", "Capricorn", "Aquarius", "Pisces"]
ORD = ["1st", "2nd", "3rd", "4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"]


# ── Chapters: from the first ### after each "Here is…" intro to the last "---"
# before the next intro (what follows that rule is the chat teaser). ────────
def locate():
    intros = [i for i, l in enumerate(LINES) if l.strip().startswith("Here is")]
    assert len(intros) == 12, len(intros)
    out = {}
    for k, s in enumerate(intros):
        head = " ".join(LINES[s:s + 4])
        sign = SIGNS[k]
        assert f"**{sign}" in head, (sign, head)
        a = next(i for i in range(s, len(LINES)) if LINES[i].startswith("### "))
        end = intros[k + 1] if k + 1 < 12 else len(LINES)
        b = max(i for i in range(a, end) if LINES[i].strip() == "---")
        out[sign] = (a, b)
    return out


B = locate()

# Layers that are about relationships, sex, the body or motherhood: never read
# for a nation or a club (the app's entity rule).
PERSONAL = re.compile(
    r"Relationship|Romance|Love|Marriage|Sex|Gold|Mother|Physical|Anatom|Body|Venus|Fidelity|Loyalty|Virgin|"
    r"Cheat|Neediness|Lying|Gym|Eye Contact|Promiscu|Magic Stick|Ran Through|Butt|Interracial|Degradation|"
    r"Appearance|Personal Alignment|Split Personalit|May Geminis|Full Moon",
    re.I,
)

# ── "At a Glance" — written for the app from each chapter (the material has no
# compendium for the Western signs). `core` is read for every subject; `personal`
# (relationships, body) only for people. ─────────────────────────────────────
GLANCE = {
    "Aries": ("The 1st sign of the Western Zodiac, matched to A, the 1st letter of the alphabet. A Fire sign (aligned with Leo) ruled by the God of War. Sharp minds built for mental gymnastics and quick, punchy one-liners, with a craving for the spotlight. Natural originators: great starters, poor finishers who need a Capricorn to take things to completion.",
              "Strikingly beautiful faces and great smiles; alpha female energy, ranked the #1 gold-digger sign and \"gone like the wind\" if the money goes. Demanding mothers; not a pacifist sign."),
    "Taurus": ("The Western sign that repeats the Chinese Ox: slow but very sure, routine-loving, extremely conservative and risk-averse, never putting all the eggs in one basket (though the Ox is angrier). An Earth sign, aligned with the nuclear family, stability and tangible assets, and built for banking, asset management and traditional finance. Before the Age of Aquarius, Taurus and Capricorn were the richest signs.",
               "Shorter, with a chunky \"Viking\" build and a thick, strong neck, the power point; the throat makes great singers. Possessive and domineering in love (the partner is property), and among the top 6 mothers."),
    "Gemini": ("The 3rd sign, aligned with the 3, the frequency of communication (C, the 3rd letter), and used as proof that numerology supersedes astrology. Cheerful, witty and in love with their own voice, though \"not as smart as they think they are\". Split personalities; the twin of Virgo, the only two signs drawn as people. May Geminis run eccentric; June Geminis (6 energy) do slightly better.",
               "Skilled liars (\"Geminine\") and a top-3 cheating sign, yet fun company and great wingmen. 50/50 mothers. The arms are the power point: legendary throwing power in the men, muscular arms in the women."),
    "Cancer": ("The 4th sign, a Water sign alongside Pisces and Scorpio, and with Pisces \"soft as a napkin\". Extremely emotional, sensitive and fragile, prone to second-guessing, and pulled hard by the full moon and by 28-day emotional cycles. A Cancer on an 11 Life Path is the most volatile combination.",
               "True romantics who marry for love, and with Venus in Cancer the #1 loyalty indicator, but needy: leave a Cancer alone too long and she will cheat. Good mothers when grounded. The chest is the power point."),
    "Leo": ("The 5th sign and a Fire sign with Aries. The biggest egos in astrology, and also the life of the party: funny, arrogant, the best sense of humour, and probably the sign most people would want to hang out with.",
            "Extremely sexual, which is why it is the 5th sign. About 2/3 of Leo men are unfaithful unless Venus is in Cancer; a Leo woman with money or fame is not faithful. Mothers who try to be their children's best friend. The lower back is the power point."),
    "Virgo": ("The 6th sign: annoyed and annoying, the ultimate pessimist who finds a problem in everything and nags without end, and the critique applies equally to Virgo men. Gemini's twin, one of the only two signs drawn as people. Slightly above-average intelligence and a tomboy style.",
              "Leans prude, sits in the bottom six for gold-digging, and parents as a 100% disciplinarian. The stomach is the power point: a big belly or ripped abs."),
    "Libra": ("The 7th sign and the only one drawn as neither animal nor human: the Scales. Its original planet was Marduk, now the asteroid belt, and its warning is \"Beware, Libra. You are being judged.\" Hates being alone and avoids open conflict: agreeable to your face, deceptive behind your back.",
              "A top-tier gold digger who plays the muse, like the Goat in Chinese astrology, and keeps a full roster. The glutes are the power point."),
    "Scorpio": ("The 8th sign and the enforcer of the Water signs: strong, silent, mysterious and anything but soft, with everything yin-yang (\"saving lives or taking lives\"). Historically the 3rd richest sign. Only one sign can ever dominate a Scorpio: Capricorn.",
                "The bodybuilding sign. Scorpio women dominate men and date younger, value a low partner count, and rank #3 for gold-digging. To handle one, dominate with the eyes. The groin is the power point."),
    "Sagittarius": ("The 9th sign and the closest Western equivalent of the Tiger, in body and in thinking. Brutally honest, with zero tact: never ask for an opinion you cannot take. To be a \"Sage\" is to be in a foreign land, and most immigrants are Sagittarians. Resists being ordered around.",
                    "Tall, with big muscular thighs: the best overall bodies in astrology. Not a gold-digger sign, unless born on the 8th, 17th or 26th; Venus decides loyalty (about 1/3 have Venus in Capricorn)."),
    "Capricorn": ("The 10th sign, the Sea Goat, and the only sign that bridges two calendar years. Exceptionally intelligent and business-minded, and made for numerology, astrology and reading systems. Historically among the richest signs, it still floats alongside Aquarius at the top. Ruled by Saturn, the karmic collector. The only sign that can dominate a Scorpio, and the finisher who completes what Aries starts.",
                  "Among the most loyal women in astrology (Venus in Capricorn is the #1 loyalty indicator) and the most often virgins, yet ranked #2 for gold-digging; the 1/3 Venus rule decides each one. The knees are the power point."),
    "Aquarius": ("The 11th sign, the Water Bearer, whose Age began on 9/11/2001. That gives Aquarians a cosmic edge for the next few hundred years and makes Aquarius the #1 richest sign. Born rebels against whatever system they are born into, in an age when esoteric knowledge replaces religious dogma.",
                 "The only sign naturally drawn outside its own race. Bored easily in love, and Venus in Aquarius is the cheating placement. The calves are the power point: the great NBA leapers."),
    "Pisces": ("The 12th and final sign, the Fish, a Water sign, and the most religious sign in astrology. The Age of Pisces (the Pope's fish mitre, Constantine the Pisces) lasted until 2001. Absorbs the energy of people and places; emotional, sensitive, and needs to be near water.",
               "A wild reputation, with the absorbed energy of a high body count leaving them \"cooked\". The feet are the power point."),
}

BODY = {
    "Aries": "Face", "Taurus": "Neck & throat", "Gemini": "Arms", "Cancer": "Chest", "Leo": "Lower back", "Virgo": "Stomach",
    "Libra": "Butt & glutes", "Scorpio": "Groin", "Sagittarius": "Thighs & legs", "Capricorn": "Knees", "Aquarius": "Calves", "Pisces": "Feet",
}
SYMBOL = {
    "Aries": "Ruled by the God of War", "Taurus": "The Bull, the Western Ox", "Gemini": "The Twins (a human sign)",
    "Cancer": "A soft Water sign", "Leo": "The Lion", "Virgo": "A human sign (Gemini's twin)", "Libra": "The Scales (neither animal nor human)",
    "Scorpio": "The enforcer of the Water signs", "Sagittarius": "The Sage in a foreign land", "Capricorn": "The Sea Goat, ruled by Saturn",
    "Aquarius": "The Water Bearer", "Pisces": "The Fish",
}
ELEMENT = {"Aries": "Fire", "Leo": "Fire", "Taurus": "Earth", "Cancer": "Water", "Scorpio": "Water", "Pisces": "Water"}

# Cross-sign facts, each tagged with the signs it concerns (all taken from the chapters).
MATRIX_FACTS = [
    ("The Codes of the Order", [
        (["Aries"], "**Aries — 1st:** Corresponds with \"A\", the 1st letter of the alphabet."),
        (["Gemini"], "**Gemini — 3rd:** Aligned with the number 3, the frequency of communication; \"Communication\" begins with C, the 3rd letter: proof that numerology supersedes astrology."),
        (["Leo"], "**Leo — 5th:** Its 5th position carries a specific cosmic reason: its sexual energy."),
        (["Libra"], "**Libra — 7th:** Its original planet was Marduk, now the asteroid belt: \"Beware, Libra. You are being judged.\""),
        (["Capricorn"], "**Capricorn — 10th:** The only sign that takes place between two calendar years, ending an old year and beginning a new one."),
        (["Aquarius"], "**Aquarius — 11th:** Its Age began on 9/11/2001, when the Twin Towers, which visually formed a giant 11, went down."),
        (["Pisces"], "**Pisces — 12th:** The final sign of the Western Zodiac."),
    ]),
    ("Chinese Counterparts", [
        (["Taurus"], "**Taurus = the Ox:** The exact sign that repeats the Chinese Ox: slow and sure, routine, no risks, possessive and domineering (the Ox is significantly angrier)."),
        (["Sagittarius"], "**Sagittarius = the Tiger:** The closest Western equivalent of the Tiger, in body style and in way of thinking."),
        (["Libra"], "**Libra and the Goat:** The Libra woman plays the \"muse\" role, identical to the Goat in Chinese astrology."),
    ]),
    ("Symbols & Elements on Record", [
        (["Gemini", "Virgo"], "**The Only Two \"People\" Signs:** Gemini and Virgo, the mutual twins of the zodiac."),
        (["Libra"], "**The Only Non-Animal, Non-Human Sign:** Libra, the Scales."),
        (["Aries", "Leo"], "**Fire:** Aries (ruled by the God of War) is aligned with Leo."),
        (["Taurus"], "**Earth:** Taurus, aligned with the nuclear family, stability and grounded physical assets."),
        (["Cancer", "Scorpio", "Pisces"], "**Water:** Cancer and Pisces are \"soft as a damn napkin\"; Scorpio is the enforcer, anything but soft. Water signs get crazy at the full moon."),
        (["Capricorn", "Aquarius"], "**The Sea Goat and the Water Bearer:** As sea levels rise in the Age of Aquarius, Capricorn swims and floats right alongside Aquarius at the top."),
        (["Capricorn"], "**Saturn:** Capricorn is ruled by Saturn, which governs the knees; to kneel in prayer is to give energy to Saturn, the karmic collector."),
    ]),
    ("Wealth Ranks & The Ages", [
        (["Taurus", "Capricorn", "Scorpio"], "**Before the Age of Aquarius:** Taurus #1, Capricorn #2 and Scorpio #3 were the richest signs in Western astrology."),
        (["Aquarius", "Capricorn"], "**Since 9/11/2001:** Aquarius is the #1 richest sign; Capricorn remains among the richest, floating alongside it."),
        (["Pisces", "Aquarius"], "**From Pisces to Aquarius:** The Age of Pisces (the Pope's fish mitre, the Christianization of Rome under Constantine the Pisces) was the age of religious dogma; the Age of Aquarius shifts humanity to esoteric knowledge, numerology and astrology."),
    ]),
    ("Pairings on Record", [
        (["Aries", "Capricorn"], "**Starter and Finisher:** Aries starts companies and projects like a starting pitcher; Capricorn steps in to take them through the 9th inning."),
        (["Capricorn", "Scorpio"], "**The Unbreakable Rule:** Capricorn is the ONLY sign that can dominate a Scorpio, a rule that \"will never, ever, ever change\"."),
        (["Aries", "Taurus"], "**The Cusp of Power:** April 20th is the Aries/Taurus cusp, fire and war with brute force: extremely angry personalities."),
        (["Gemini", "Virgo"], "**The Twins:** Gemini and Virgo are paired like twins (Gemini physically slightly larger)."),
    ]),
]

PERSONAL_FACTS = [
    ("The Venus Loyalty Rules", [
        (["Cancer", "Capricorn"], "**Venus in Cancer or Capricorn:** The #1 indicator of absolute marital loyalty in a woman."),
        (["Sagittarius", "Capricorn"], "**Venus in Sagittarius:** Devoted, loving and ride-or-die, until they wake up one morning and suddenly love you no more."),
        (["Aquarius", "Capricorn"], "**Venus in Aquarius:** The unfaithful placement; meant to cheat, and will eventually leave."),
        (["Leo", "Virgo"], "**Venus in Leo or Virgo:** Not faithful (Leo men); a Leo man is only somewhat faithful with Venus in Cancer."),
        (["Capricorn", "Sagittarius", "Aquarius"], "**The 1/3 Rule:** About 1/3 of Capricorns have Venus in Capricorn, 1/3 in Sagittarius and 1/3 in Aquarius; about 1/3 of Sagittarians have Venus in Capricorn."),
    ]),
    ("Gold-Digger Ranks", [
        (["Aries"], "**#1 Aries:** Strictly about the bag; \"gone like the wind\" if the man goes broke."),
        (["Capricorn"], "**#2 Capricorn:** Might stay through a financial fall if he shows the drive to get the money back."),
        (["Scorpio"], "**#3 Scorpio.**"),
        (["Libra"], "**Top tier, the muse finesse:** Libra charms wealth from powerful men instead of demanding it."),
        (["Cancer", "Sagittarius", "Virgo", "Gemini"], "**Not gold diggers:** Cancer marries for love; Sagittarius is not a gold-digger sign; Virgo sits in the bottom six; May Gemini women would rather have a \"good magic stick\" than money."),
        (["Cancer", "Sagittarius"], "**The Numerology Override:** Born on an 8th, 17th, 26th or 28th, the numbers override the sign and bring gold-digging tendencies."),
    ]),
    ("Motherhood on Record", [
        (["Taurus"], "**Taurus:** Stays home to nurture; ranked in the top 6 best mothers."),
        (["Aries"], "**Aries:** Demanding and strict; hires nannies to do her own thing."),
        (["Gemini"], "**Gemini:** 50/50, great on good days and \"absolute trash\" on bad ones."),
        (["Cancer"], "**Cancer:** Very good if grounded; undermined by self-doubt when not."),
        (["Leo"], "**Leo:** Tries to be the children's best friend and mother at once."),
        (["Virgo"], "**Virgo:** Strict, harsh, 100% disciplinarians."),
    ]),
]


def facts_text(groups, sign, head_mine):
    mine = [f for _, fs in groups for (signs, f) in fs if sign in signs]
    lines = []
    if mine:
        lines.append(f"#### {head_mine}")
        lines += [f"• {f}" for f in mine]
        lines.append("")
    for title, fs in groups:
        lines.append(f"#### {title}")
        lines += [f"• {f}" for _, f in fs]
        lines.append("")
    return "\n".join(lines).strip()


def matrix_text(sign):
    k = SIGNS.index(sign)
    order = "#### The Wheel\n" + "\n".join(
        f"• **{ORD[i]} — {s}:** {SYMBOL[s]}{' · ' + ELEMENT[s] if s in ELEMENT else ''}{' · your sign' if s == sign else ''}" for i, s in enumerate(SIGNS))
    return facts_text(MATRIX_FACTS, sign, f"Where {sign} Stands") + "\n\n" + order


def body_text(sign):
    body = "#### The Body Map — Power Points, Head to Toe\n" + "\n".join(
        f"• **{s}:** {BODY[s]}{' · your sign' if s == sign else ''}" for s in SIGNS) + \
        "\n• **The Rule:** In Western astrology every sign has a physical energy point; it is the sign's power point and its most sensitive zone."
    return body + "\n\n" + facts_text(PERSONAL_FACTS, sign, f"Where {sign} Stands")


signs = {}
for k, sign in enumerate(SIGNS):
    secs = split_sections(*B[sign])
    core, personal = GLANCE[sign]
    layers = [{"title": "At a Glance", "text": core, "personalText": personal, "glance": True}]
    for title, text in secs:
        title = title.replace("The numerologist's Personal Alignment", "The Founding Numerologist's Alignment")
        layer = {"title": title, "text": text}
        if PERSONAL.search(title):
            layer["personal"] = True
        layers.append(layer)
    layers.append({"title": "The Western Matrix — Codes, Counterparts & Ranks", "text": matrix_text(sign), "matrix": True, "expounded": True})
    layers.append({"title": "The Body Map, Venus & Loyalty Rules", "text": body_text(sign), "bodyMap": True, "personal": True, "expounded": True})
    for i, l in enumerate(layers):
        l["id"] = f"w{i + 1}"
    signs[sign] = {
        "title": sign,
        "subtitle": f"The {ORD[k]} Western sign · {SYMBOL[sign]}",
        "layers": layers,
    }

data = {"signs": signs, "order": SIGNS, "body": BODY}
blob = json.dumps(data, ensure_ascii=False)
for bad in ["GG33", "Gary", "the sources", "Would you like", "Here is", "up next", "=====PAGE", "\\\\("]:
    assert bad not in blob, bad
assert not re.search(r"\bsources?\b", blob, re.I), re.search(r".{40}\bsources?\b.{40}", blob, re.I).group(0)

# Coverage: every 5-word run of every chapter survives in the output.
def words(t):
    t = re.sub(r"[*=#•◦`\\]|rightarrow", " ", t)
    return re.findall(r"[\w'’$%°.-]+", t.lower())


def grams(ws, n=5):
    return {tuple(ws[i:i + n]) for i in range(len(ws) - n + 1)}


missing = 0
for sign, (a, b) in B.items():
    src = "\n".join(re.sub(r"^#+\s*\**\d+\.\s*", "", l) for l in LINES[a:b] if l.strip() != "---")
    src = neutralise(clean_inline(src)).replace("The numerologist's Personal Alignment", "The Founding Numerologist's Alignment")
    out = " ".join(l["title"] + " " + l["text"] for l in signs[sign]["layers"])
    miss = grams(words(src)) - grams(words(out))
    if miss:
        print(sign, "missing", len(miss), [" ".join(m) for m in list(miss)[:5]])
    missing += len(miss)
assert missing == 0, missing

OUT.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
print("signs:", {s: len(signs[s]["layers"]) for s in SIGNS})
print("bytes:", OUT.stat().st_size)
