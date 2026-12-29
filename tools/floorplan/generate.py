"""Regenerate the Summit Station floor SVGs into public/floors."""
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
OUT = Path(__file__).resolve().parents[2] / 'public' / 'floors'

sys.path.insert(0, str(ROOT))

import floors
from postprocess import process

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    floors.OUT_DIR = str(OUT)
    print('main', floors.build_main())
    print('upper', floors.build_upper())
    print('basement', floors.build_basement())
    process(OUT)
    print('wrote', OUT)

if __name__ == '__main__':
    main()
