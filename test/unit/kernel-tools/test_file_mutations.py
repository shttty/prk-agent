from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from hashline import HashlineError, Session


class FileMutationsTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.cwd = Path(tmp.name)
        self.calls = []
        self.session = Session(execute=self.record)

    def record(self, name, args):
        self.calls.append((name, args))
        return {}

    def test_invalid_edit_shapes_are_rejected_without_touching_the_file(self):
        file = self.cwd / "edit.txt"
        source = b"one\ntwo\nthree\n"
        file.write_bytes(source)
        path = str(file)
        first, second, third = self.show(path)
        cases = [
            (([],), "nonempty list"),
            (([(first, "x")], None), "no separate text"),
            (([[first, "x"]],), "tuple"),
            (([(first,)],), "tuple"),
            (([(first, "one", "new")],), "tuple"),
            (([(first, 3)],), "UTF-8 string"),
            (([{"op": "replace", "start": first, "end": first, "text": "x"}],), "tuple"),
            (({"op": "insert", "ref": first, "where": "before", "text": "x"},), "Use edit"),
            ((" " + first, "x"), "edit target"),
            (("after:" + first + "\n", "x"), "edit target"),
            ((f"before:{first}..{second}", "x"), "edit target"),
            ((f"{first}...{second}", "x"), "edit target"),
            ((f"{third}..{second}", "x"), "reversed"),
            (([(f"{first}..{third}", "x"), (second, "y")],), "overlap"),
            (([(f"after:{first}", "x"), (f"before:{second}", "y")],), "overlap"),
        ]
        for args, message in cases:
            with self.subTest(args=args), self.assertRaisesRegex(ValueError, message):
                self.session.edit(path, *args)
        self.assertEqual(self.calls, [])
        self.assertEqual(file.read_bytes(), source)

    def test_range_requires_displayed_and_unchanged_interior_lines(self):
        file = self.cwd / "range.txt"
        path = str(file)
        file.write_bytes(b"one\ntwo\nthree\n")
        first, = self.show(path, limit=1)
        third, = self.show(path, offset=3)
        with self.assertRaisesRegex(HashlineError, "contains unread lines"):
            self.session.edit(path, f"{first}..{third}", "x")
        self.show(path, offset=2, limit=1)
        file.write_bytes(b"one\nchanged\nthree\n")
        for target in (f"{first}..{third}", f"before:{first[:-1]}{'0' if first[-1] != '0' else '1'}"):
            with self.subTest(target=target), self.assertRaises(HashlineError):
                self.session.edit(path, target, "x")
        self.assertEqual(self.calls, [])

    def test_stale_batch_reference_prevents_every_native_edit(self):
        first, second = (str(self.cwd / name) for name in ("first.txt", "second.txt"))
        Path(first).write_bytes(b"key=one\n")
        Path(second).write_bytes(b"key=two\n")
        a, = self.show(first)
        b, = self.show(second)
        Path(second).write_bytes(b"changed outside the session\n")
        with self.assertRaisesRegex(HashlineError, "Changed, deleted, out-of-window or ambiguous reference"):
            self.session.edit({first: [(a, "key=new")], second: [(b, "key=new")]})
        self.assertEqual(self.calls, [])
        self.assertEqual(Path(first).read_bytes(), b"key=one\n")
        self.assertEqual(Path(second).read_bytes(), b"changed outside the session\n")

    def test_invalid_batch_write_has_no_native_calls_or_directory_creation(self):
        first = str(self.cwd / "missing" / "first.txt")
        second = self.cwd / "existing.txt"
        second.write_bytes(b"existing\n")
        cases = [
            (({},), "nonempty dict"),
            (({first: "first"}, "separate"), "no separate content"),
            (({first: "first"}, None), "no separate content"),
            (({first: "first", 2: "invalid"},), "path must be a nonempty string"),
            (({first: "first", "": "invalid"},), "path must be a nonempty string"),
            (({first: "first", str(second): None},), "UTF-8 string"),
            (({first: "first", str(second): "nul\0"},), "UTF-8 string"),
            (({first: "first", str(second): "unread"},), "Read the existing file"),
            (({first: "first", str(self.cwd / "missing"): "parent"},), "parents of one another"),
            (({first: "first", first.replace("/first.txt", "/./first.txt"): "same"},), "distinct files"),
        ]
        for args, message in cases:
            with self.subTest(args=args), self.assertRaisesRegex(ValueError, message):
                self.session.write(*args)
        self.show(str(second))
        second.write_bytes(b"changed\n")
        with self.assertRaisesRegex(HashlineError, "read the file again"):
            self.session.write({first: "first", str(second): "stale"})
        self.assertEqual(self.calls, [])
        self.assertFalse(Path(first).parent.exists())
        self.assertEqual(second.read_bytes(), b"changed\n")

    def show(self, path, **kwargs):
        view = self.session.read(path, **kwargs)
        self.calls.clear()
        return [line.split("│", 1)[0] for line in str(view).splitlines() if "│" in line]
