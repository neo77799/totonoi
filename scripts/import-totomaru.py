"""Build the dialogue catalog from the 「ととまる_セリフ1000件追加版」 workbook.

Usage: python scripts/import-totomaru.py path/to/workbook.xlsx
"""

import argparse
import json
from pathlib import Path
import re
from xml.etree import ElementTree as ET
from zipfile import ZipFile


XML_NS = {"sheet": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
REL_NS = {"rel": "http://schemas.openxmlformats.org/package/2006/relationships"}
REL_ATTR = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id"

# Each block in the workbook starts with the ID below. Blocks with the same
# runtime scene are combined, so both the original and the added lines can play.
SCENES = {
    1: "entranceFirst", 54: "entrance", 107: "entranceAway",
    160: "holdSetup", 213: "holdActive", 266: "holdSoon", 319: "holdAchieved",
    372: "holdFailed", 425: "holdRestored", 478: "surveyPartner",
    531: "surveySelf", 584: "surveyWithPartner", 637: "surveyOtomo",
    690: "otomoVideo", 743: "otomoPhoto", 796: "otomoIllustration",
    849: "otomoManga", 902: "otomoGame", 955: "otomoText", 1008: "otomoAudio",
    1061: "otomoImagination", 1114: "otomoCustom", 1140: "otomoUnspecified",
    1167: "surveyUrge", 1220: "reviewRecent", 1273: "reviewShortGap",
    1325: "reviewGap", 1377: "reviewAway", 1429: "timerStart",
    1481: "cooldownStart", 1533: "cooldownEnd", 1585: "timerStop",
    1637: "recordSaved", 1689: "measurementSaved", 1741: "timerResumeStopped",
    1793: "otomoSettings", 1845: "reviewSavedPlan", 1897: "holdLong",
    1949: "entranceHold", 2001: "holdConfirmCurrent", 2005: "holdConfirmPast",
    2009: "holdConfirmFuture", 2013: "timerResumeStopped", 2017: "holdBlockedByTimer",
    2021: "holdConfirmChanged", 2025: "reviewToday", 2065: "surveyPartnerFirst",
    2105: "reviewShortGap", 2145: "reviewGap", 2185: "reviewAway",
    2225: "reviewLongGap", 2265: "reviewEditedPlan", 2305: "reviewHiddenOtomo",
    2345: "otomoCustom", 2385: "otomoAudio", 2425: "otomoIllustration",
    2465: "otomoManga", 2505: "otomoPhoto", 2545: "surveyUrgeSkipped",
    2585: "holdAchieved", 2625: "holdConfirmChanged", 2665: "cooldownRepeat",
    2705: "cooldownResume", 2745: "cooldownStop", 2785: "measurementWithCooldown",
}

MOODS = {
    "まじめ顔": "normal", "ほほえみ": "happy", "てれ顔": "shy",
    "おやすみ顔": "sleepy", "にやり": "smirk", "焦り顔": "flustered",
}


def parse_rows(book, title):
    workbook = ET.fromstring(book.read("xl/workbook.xml"))
    rels = ET.fromstring(book.read("xl/_rels/workbook.xml.rels"))
    paths = {rel.attrib["Id"]: rel.attrib["Target"] for rel in rels.findall("rel:Relationship", REL_NS)}
    sheet = next(item for item in workbook.findall("sheet:sheets/sheet:sheet", XML_NS) if item.attrib["name"] == title)
    target = paths[sheet.attrib[REL_ATTR]]
    xml = ET.fromstring(book.read(target.lstrip("/") if target.startswith("/") else "xl/" + target))
    shared = []
    if "xl/sharedStrings.xml" in book.namelist():
        strings = ET.fromstring(book.read("xl/sharedStrings.xml"))
        shared = ["".join(t.text or "" for t in node.findall(".//sheet:t", XML_NS)) for node in strings]

    for row in xml.findall("sheet:sheetData/sheet:row", XML_NS):
        if int(row.attrib["r"]) < 7:
            continue
        values = {}
        for cell in row:
            column = re.match(r"[A-Z]+", cell.attrib["r"]).group()
            value = cell.findtext("sheet:v", namespaces=XML_NS)
            if cell.get("t") == "inlineStr":
                value = "".join(t.text or "" for t in cell.findall(".//sheet:t", XML_NS))
            elif cell.get("t") == "s":
                value = shared[int(value)]
            values[column] = value
        if values.get("B"):
            yield values


def validated_line(mood, text):
    if not text or set(re.findall(r"\{(.*?)\}", text)) - {"otomo", "days", "remaining"}:
        raise ValueError(f"Unexpected dialogue text: {text!r}")
    return [MOODS[mood], text]


def current_timer_line(scene, text):
    if scene not in {"timerStop", "timerResumeStopped", "cooldownStop"}:
        return text
    replacements = {
        "ととのいとして残す？ 時間だけ残す？": "残すなら、ととのいの記録に時間も添えられるよ。",
        "時間だけ記録することもできるよ。": "ととのいの記録にこの時間を残せるよ。",
        "時間だけ残したいなら、そっちを選べるよ。": "休憩の内訳も、ととのいの記録に残せるよ。",
        "ととのいとして残すか、計測だけ残すか選べるよ。": "ととのいとして保存するか、ここで決められるよ。",
        "カレンダーに出すかは、ここで決められるよ。": "ととのいとして保存すると、カレンダーにも記録できるよ。",
        "慌てず、保存したい方を選んでね。": "慌てず、保存するか決めてね。",
        "記録の仕方を選ぶところまで戻ったよ。": "保存前の記録に戻ったよ。",
        "まだ選んでいない保存方法があるよ。": "まだ保存していない計測があるよ。",
        "どっちの方法で保存する？": "保存するか決められるよ。",
        "残したい方を選んでね。": "残すなら、ととのいとして保存してね。",
        "どう残すか、ここでゆっくり決めてね。": "保存するか、ゆっくり決めてね。",
        "残し方はここで選べるよ。": "残すなら、ととのいとして保存してね。",
    }
    for previous, updated in replacements.items():
        text = text.replace(previous, updated)
    return text


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("workbook", type=Path)
    args = parser.parse_args()
    out = Path(__file__).resolve().parents[1] / "client/src/support/dialogue/catalog.json"
    main_lines, praise_lines = {}, {}
    with ZipFile(args.workbook) as book:
        lines = list(parse_rows(book, "セリフ一覧"))
        praise = list(parse_rows(book, "保存後の反応"))
    if len(lines) != 2824 or len(praise) != 400:
        raise ValueError(f"Expected 2,824 dialogue and 400 praise lines; got {len(lines)} and {len(praise)}")

    for index, row in enumerate(lines, 1):
        if row["B"] != f"TT-{index:04}":
            raise ValueError(f"Unexpected dialogue ID: {row['B']}")
        if index in SCENES:
            scene = SCENES[index]
        main_lines.setdefault(scene, []).append(validated_line(row["H"], current_timer_line(scene, row["I"])))

    for index, row in enumerate(praise, 1):
        if row["B"] != f"TR-{index:03}":
            raise ValueError(f"Unexpected praise ID: {row['B']}")
        scores = [0 if row[col] == "未入力" else int(row[col]) for col in ("D", "E")]
        if any(rank not in range(6) for rank in scores):
            raise ValueError(f"Unexpected praise scores: {scores}")
        praise_lines.setdefault(f"{scores[0]}:{scores[1]}", []).append(validated_line(row["G"], row["H"]))
    if len(praise_lines) != 36:
        raise ValueError("Praise must cover all combinations, including missing ranks")

    out.parent.mkdir(parents=True, exist_ok=True)
    # Keep one candidate per line so an Excel edit produces a readable Git diff.
    with out.open("w", encoding="utf-8", newline="\n") as target:
        target.write("{\n")
        for field, groups in (("scenes", main_lines), ("praise", praise_lines)):
            target.write(f'  "{field}": {{\n')
            for index, (key, candidates) in enumerate(groups.items(), 1):
                target.write(f'    "{key}": [\n')
                target.write(",\n".join("      " + json.dumps(line, ensure_ascii=False) for line in candidates))
                target.write("\n    ]" + ("," if index < len(groups) else "") + "\n")
            target.write("  }" + ("," if field == "scenes" else "") + "\n")
        target.write("}\n")
    print(f"Imported {len(lines)} dialogue lines and {len(praise)} praise lines into {out}")


if __name__ == "__main__":
    main()
