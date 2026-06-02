# scalpel-importer

Scalpel plugin for importing and inspecting Path of Exile build data.

Host application: [Scalpel overlay](https://github.com/scalpelpoe/scalpel).

Supported inputs:

- Path of Building export code
- `pobb.in` URL
- Raw PoB XML export
- Official GGG `.build` JSON file


## Install In Scalpel (Unpacked)

If you do not have the overlay installed yet, start with the main Scalpel project:
[https://github.com/scalpelpoe/scalpel](https://github.com/scalpelpoe/scalpel)

1. Open Scalpel and go to Settings -> Developer.
2. Enable Developer mode.
3. Click Load unpacked plugin and select this project's `dist/` directory.
4. Restart Scalpel.
5. Open the `Importer` tab.

## What The Plugin Shows

- Build summary (source, class, ascendancy, level)
- Skill sets and skill groups
- Item sets and parsed item summaries

## Storage

Latest imported build is stored in browser local storage under:

- `SCALPEL_IMPORTER_BUILD_V1`

## Notes

- `pobb.in` URLs are resolved through the raw endpoint (`/raw`) before decode.
- This project uses `pob-parser` for PoB decode and URL handling.

