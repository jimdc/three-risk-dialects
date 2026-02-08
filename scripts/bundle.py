#!/usr/bin/env python3
"""
Bundle lab HTML files into self-contained single-file pages.

Reads modular source (labs/ with ES module imports, site/style.css)
and produces standalone HTML files that work:
- From file:// protocol (no server needed)
- On GitHub Pages
- On any static host

The shared/ modules remain as canonical source. This script inlines
them into each lab's HTML at build time.
"""

import os
import re
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(SCRIPT_DIR)

SHARED_MODULES = {
    # jargon-toggle imports resolve to lens-toggle.js (the actual implementation).
    # jargon-toggle.js is a pure re-export wrapper that becomes empty after stripping.
    # By mapping the import path directly to lens-toggle.js, we skip the empty wrapper.
    "../../shared/i18n/jargon-toggle.js": os.path.join(PROJECT_ROOT, "shared/i18n/lens-toggle.js"),
    "../shared/i18n/jargon-toggle.js": os.path.join(PROJECT_ROOT, "shared/i18n/lens-toggle.js"),
    "../../shared/i18n/lens-toggle.js": os.path.join(PROJECT_ROOT, "shared/i18n/lens-toggle.js"),
    "../shared/i18n/lens-toggle.js": os.path.join(PROJECT_ROOT, "shared/i18n/lens-toggle.js"),
    "../../shared/math/leverage.js": os.path.join(PROJECT_ROOT, "shared/math/leverage.js"),
    "../../shared/math/options.js": os.path.join(PROJECT_ROOT, "shared/math/options.js"),
    "../../shared/math/drawdown.js": os.path.join(PROJECT_ROOT, "shared/math/drawdown.js"),
    "../../shared/math/bonds.js": os.path.join(PROJECT_ROOT, "shared/math/bonds.js"),
    "../../shared/charts/chart.js": os.path.join(PROJECT_ROOT, "shared/charts/chart.js"),
    "../../shared/components/slider.js": os.path.join(PROJECT_ROOT, "shared/components/slider.js"),
    "../../shared/quiz/quiz.js": os.path.join(PROJECT_ROOT, "shared/quiz/quiz.js"),
}

CSS_PATH = os.path.join(PROJECT_ROOT, "site/style.css")


def read_file(path):
    with open(path, "r") as f:
        return f.read()


def strip_module_syntax(js_content):
    """Remove ES module syntax (import/export) from JS content."""
    # Remove import statements: import { ... } from "...";
    js_content = re.sub(
        r"^\s*import\s*\{[^}]*\}\s*from\s*\"[^\"]*\";\s*$",
        "",
        js_content,
        flags=re.MULTILINE,
    )
    # Remove re-export statements: export { ... } from "...";
    js_content = re.sub(
        r"^\s*export\s*\{[^}]*\}\s*from\s*\"[^\"]*\";\s*$",
        "",
        js_content,
        flags=re.MULTILINE,
    )
    # Remove standalone export blocks: export { ... };
    js_content = re.sub(
        r"^\s*export\s*\{[^}]*\};\s*$",
        "",
        js_content,
        flags=re.MULTILINE,
    )
    # Remove 'export ' prefix from declarations
    js_content = re.sub(r"^export\s+", "", js_content, flags=re.MULTILINE)
    return js_content


def collect_imported_names(html_content):
    """Extract all imported names from import statements in the HTML."""
    names = []
    for match in re.finditer(r"import\s*\{([^}]+)\}\s*from\s*\"[^\"]+\";", html_content):
        raw = match.group(1)
        for name in raw.split(","):
            name = name.strip()
            if name:
                names.append(name)
    return names


def bundle_lab(html_path, output_path):
    """Bundle a single lab HTML file into a self-contained page."""
    html = read_file(html_path)

    # 1. Collect all shared JS modules that this lab imports
    imported_modules = []
    for pattern, file_path in SHARED_MODULES.items():
        if pattern in html:
            imported_modules.append(file_path)

    # 2. Build combined JS from shared modules (strip imports/exports, deduplicate)
    shared_js_parts = []
    seen_paths = set()
    for mod_path in imported_modules:
        real_path = os.path.realpath(mod_path)
        if real_path in seen_paths:
            continue
        seen_paths.add(real_path)
        js = read_file(mod_path)
        js = strip_module_syntax(js)
        shared_js_parts.append(f"// --- {os.path.basename(mod_path)} ---\n{js}")

    shared_js = "\n".join(shared_js_parts)

    # 3. Remove import statements from the inline script
    html = re.sub(
        r"\s*import\s*\{[^}]*\}\s*from\s*\"[^\"]*\";\s*\n?",
        "\n",
        html,
    )

    # 4. Change <script type="module"> to <script> (no longer a module)
    html = html.replace('<script type="module">', "<script>")

    # 5. Inject shared JS at the start of the <script> block
    html = html.replace(
        "<script>",
        f"<script>\n// === Shared modules (inlined at build time) ===\n{shared_js}\n// === Lab code ===\n",
        1,
    )

    # 6. Inline CSS: replace <link rel="stylesheet" href="../../site/style.css">
    css_content = read_file(CSS_PATH)
    css_link_pattern = r'<link\s+rel="stylesheet"\s+href="[^"]*style\.css"\s*/?>'
    html = re.sub(css_link_pattern, f"<style>\n{css_content}\n</style>", html)

    # 7. Write output
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w") as f:
        f.write(html)

    print(f"  Bundled: {os.path.relpath(output_path, PROJECT_ROOT)}")


def bundle_static_page(html_path, output_path):
    """Bundle a static HTML page (docs, site index) by inlining CSS only."""
    html = read_file(html_path)

    css_content = read_file(CSS_PATH)
    # Match various relative paths to style.css
    css_link_pattern = r'<link\s+rel="stylesheet"\s+href="[^"]*style\.css"\s*/?>'
    html = re.sub(css_link_pattern, f"<style>\n{css_content}\n</style>", html)

    # Rewrite nav links to be relative within dist/
    # In dist, everything is flat: site/, labs/, docs/ are siblings
    # The existing relative paths should work as-is since we preserve structure

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    with open(output_path, "w") as f:
        f.write(html)

    print(f"  Bundled: {os.path.relpath(output_path, PROJECT_ROOT)}")


def main():
    dist_dir = os.path.join(PROJECT_ROOT, "dist")

    print("Bundling Interactive Mechanism Labs...")
    print(f"Output: {dist_dir}")
    print()

    # Labs
    labs = [
        ("labs/leverage-liquidation/index.html", "labs/leverage-liquidation/index.html"),
        ("labs/options-payoff/index.html", "labs/options-payoff/index.html"),
        ("labs/drawdown-recovery/index.html", "labs/drawdown-recovery/index.html"),
        ("labs/yield-curve/index.html", "labs/yield-curve/index.html"),
        ("labs/order-book/index.html", "labs/order-book/index.html"),
        ("labs/bond-duration/index.html", "labs/bond-duration/index.html"),
        ("labs/volatility/index.html", "labs/volatility/index.html"),
        ("labs/put-call-parity/index.html", "labs/put-call-parity/index.html"),
        ("labs/dca-vs-lump-sum/index.html", "labs/dca-vs-lump-sum/index.html"),
    ]
    for src_rel, dst_rel in labs:
        src = os.path.join(PROJECT_ROOT, src_rel)
        dst = os.path.join(dist_dir, dst_rel)
        bundle_lab(src, dst)

    # Pages with JS module imports (inline both CSS and JS)
    pages_with_js = [
        ("site/index.html", "site/index.html"),
        ("docs/methods.html", "docs/methods.html"),
        ("docs/sources.html", "docs/sources.html"),
    ]
    for src_rel, dst_rel in pages_with_js:
        src = os.path.join(PROJECT_ROOT, src_rel)
        dst = os.path.join(dist_dir, dst_rel)
        bundle_lab(src, dst)

    print()
    print("Done. All files are self-contained (no external dependencies).")
    print(f"Open any file directly: file://{dist_dir}/site/index.html")


if __name__ == "__main__":
    main()
