"""Allow `python -m parser` to invoke the CLI."""

from parser.cli import main

if __name__ == "__main__":
    raise SystemExit(main())
