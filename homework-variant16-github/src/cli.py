"""Read the source from standard input and write YAML to --output."""

import argparse
from pathlib import Path
import sys

from .syntax import ConfigError
from .translate import translate


def main():
    parser = argparse.ArgumentParser(description="Учебный язык → YAML")
    parser.add_argument("-o", "--output", required=True, type=Path)
    options = parser.parse_args()
    try:
        text = sys.stdin.buffer.read().decode("utf-8-sig")
        yaml = translate(text)
        options.output.write_text(yaml, encoding="utf-8", newline="\n")
    except (ConfigError, OSError, UnicodeError, RecursionError) as error:
        print(f"Ошибка: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
