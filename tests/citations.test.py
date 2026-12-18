"""Offline regression checks for the vendored citation ledger."""
from pathlib import Path
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "library/grounded-citations/scripts"))
import sources as ledger

ZH = "此系統支援多台裝置同時運作"
SOURCE = "\n## Sources\n[1] https://example.org\n"
ENTRY = {"id": 1, "url": "https://example.org", "quotes": [{"text": ZH}]}


class CoverageTest(unittest.TestCase):
    def verify(self, draft, minimum=1, sources=()):
        with tempfile.TemporaryDirectory() as directory:
            file = Path(directory) / "draft.md"
            file.write_text(draft, encoding="utf-8")
            return ledger.verify_draft(file, list(sources), strict=True,
                                       min_coverage=minimum, require_evidence=True)

    def test_unmarked(self):
        for draft in [ZH + "。第二輪測試尚未完成。", "The system supports multiple devices."]:
            self.assertEqual(self.verify(draft)[0], 1)
        self.assertEqual(len(ledger._sentences("可以使用嗎？尚未測試！請稍候。")), 3)

    def test_citation_belongs_to_one_sentence(self):
        for first in [ZH + "[1]。", ZH + "。[1]", ZH + "。 [1] ", "支援 Android 16。[1]"]:
            draft = first + "第二輪測試尚未完成。" + SOURCE
            with self.subTest(first=first):
                self.assertEqual(self.verify(draft, .5, [ENTRY])[0], 0)
                self.assertEqual(self.verify(draft, .51, [ENTRY])[0], 1)
        self.assertEqual(self.verify("第一句沒有來源。這句有來源[1]。" + SOURCE, 1, [ENTRY])[0], 1)

    def test_mixed_punctuation(self):
        for mark in ".!?":
            draft = f"第一項沒有來源{mark}第二項有來源[1]。" + SOURCE
            self.assertEqual(self.verify(draft, 1, [ENTRY])[0], 1)
        self.assertEqual(len(ledger._sentences("連結 https://example.org/ 與 2.5 版可用。")), 1)

    def test_han_domain_is_not_a_sentence_boundary(self):
        draft = "查詢 https://example.台灣/服務 可申請。[1]" + SOURCE
        self.assertEqual(self.verify(draft, 1, [ENTRY])[0], 0)
        missing = "查詢 https://example.台灣/服務。第二句有來源[1]。" + SOURCE
        self.assertEqual(self.verify(missing, 1, [ENTRY])[0], 1)
        after_host = "請參閱 https://example.org. 第二句有來源[1]。" + SOURCE
        self.assertEqual(self.verify(after_host, 1, [ENTRY])[0], 1)

    def test_empty_scope(self):
        for draft in ["", "# 測試標題", "| 樣本 | 次數 |", "```\n內文只有程式碼。\n```"]:
            self.assertEqual(self.verify(draft)[0], 1)
            for threshold in [0, None]:
                self.assertEqual(self.verify(draft, threshold)[0], 0)
        for invalid in [-1, 1.01, float("nan")]:
            self.assertNotEqual(self.verify(ZH, invalid)[0], 0)

    def test_provenance_is_not_evidence(self):
        self.assertEqual(self.verify(ZH + "。[unverified]")[0], 0)
        good = ZH + "[1][unverified]。第二輪測試尚未完成。" + SOURCE
        self.assertEqual(self.verify(good, 1, [ENTRY])[0], 1)
        self.assertEqual(self.verify(good, .5, [ENTRY])[0], 0)
        for draft, entries in [(good.replace("[1]", "[2]"), [ENTRY]),
                               (good.replace("example.org", "example.net"), [ENTRY]),
                               (good, [dict(ENTRY, quotes=[])])]:
            self.assertEqual(self.verify(draft, .5, entries)[0], 1)

    def test_chinese_evidence(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / "ledger.json"
            ledger.save_ledger(path, {"version": 1, "sources": [dict(ENTRY, quotes=[])]})
            for quote in ["此", "[此](https://example.org/測試測試測試)", "。！！", ZH + "失敗", "two words"]:
                with self.assertRaises(SystemExit):
                    ledger.attach_quote(path, 1, quote, ZH + "。two words")
            ledger.attach_quote(path, 1, ZH, ZH + "。")
            self.assertEqual(ledger.load_ledger(path)["sources"][0]["quotes"][0]["text"], ZH)


if __name__ == "__main__":
    unittest.main()
