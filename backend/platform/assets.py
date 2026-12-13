"""Keep browser URLs stable while grouping source files by feature."""
from backend.surveys.survey import PUBLIC

# This manifest is the complete list of static files served by the HTTP handler.
# Only leaf names are routed. No path supplied by a client is opened directly.
BUNDLES = {
    "core": """app experience119 calendar experience112 navigation112 night preferences select style ui""",
    "assets": """design.svg icons.svg logo.png""",
    "vendor": """flatpickr qr""",
    "i18n": """release116 admin-en admin-ja editor-en editor-ja extra interface-i18n languages locales portal-en portal-ja report-en report-ja""",
    "features/surveys": """builder builder111 quality116 logic119 editor119 design115 collection distribute fill fill111 fill-guard studio flow117""",
    "features/portal": """demo gallery guard site template-forms updates""",
    "features/reporting": """analysis111 analysis119 monitor116 briefs brief-pdf export112 insights report stats compare117 wall117 layout118""",
    "features/workspace": """access console permissions workspace organize118 center118""",
    "features/collaboration": """revisions teams projects115 team117 team118""",
}

MIME = {".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png"}


def load_assets():
    paths = {}
    for folder, names in BUNDLES.items():
        for name in names.split():
            asset = PUBLIC / folder / name
            candidates = [asset] if asset.suffix else [asset.with_suffix(s) for s in (".js", ".css")]
            found = False
            for item in candidates:
                if item.is_file():
                    if item.name in paths or item.is_symlink():
                        raise RuntimeError(f"Invalid static file: {item.name}")
                    paths[item.name] = item
                    found = True
            if not found:
                raise RuntimeError(f"Missing frontend module: {folder}/{name}")
    return paths


PATHS = load_assets()
# Cached clients may still request the original icon URL.
PATHS["logo.svg"] = PATHS["logo.png"]
TYPES = {name: MIME[item.suffix] for name, item in PATHS.items()}
