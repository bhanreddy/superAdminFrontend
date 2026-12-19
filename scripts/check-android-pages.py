"""Check a signed AAB without building. Requires Python 3 and Google's bundletool."""
import argparse
import struct
import subprocess
import zipfile

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("bundle")
parser.add_argument("--bundletool-jar")
args = parser.parse_args()
tool = ["java", "-jar", args.bundletool_jar] if args.bundletool_jar else ["bundletool"]
config = subprocess.check_output(tool + ["dump", "config", "--bundle", args.bundle], text=True)
errors = []
if "PAGE_ALIGNMENT_16K" not in config:
    errors.append("Bundle does not request 16 KB ZIP alignment")

count = 0
with zipfile.ZipFile(args.bundle) as bundle:
    for name in bundle.namelist():
        if not name.endswith(".so") or "/lib/" not in name:
            continue
        if name.split("/")[-2] not in ("arm64-v8a", "x86_64"):
            continue
        count += 1
        data = bundle.read(name)
        if not data.startswith(b"\x7fELF\x02\x01"):
            errors.append(f"{name}: expected little-endian ELF64")
            continue
        offset = struct.unpack_from("<Q", data, 32)[0]
        size, entries = struct.unpack_from("<HH", data, 54)
        loads = []
        for index in range(entries):
            kind, _, start, address, _, _, _, align = struct.unpack_from(
                "<II6Q", data, offset + size * index
            )
            if kind == 1:  # PT_LOAD
                loads.append(align >= 16384 and (start - address) % 16384 == 0)
        if not loads or not all(loads):
            errors.append(f"{name}: incompatible load segments")
if not count:
    errors.append("No 64-bit libraries found")
print(f"Checked {count} libraries, found {len(errors)} issues")
if errors:
    raise SystemExit("\n".join(errors))
