"""Build site/img/us-states.svg from the us-atlas TopoJSON file.

Source: us-atlas 3.0.1, states-albers-10m.json (ISC licence, Mike Bostock),
made from US Census Bureau cartographic boundary files (public domain).
Download it first, then run:

    python3 tools/build_map_svg.py path/to/states-albers-10m.json site/img/us-states.svg

The file is already projected (Albers USA, 975 x 610), so this script only
decodes the TopoJSON arcs into one SVG path per state.
"""
import json
import re
import sys


def slugify(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def decode_arcs(topo):
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    arcs = []
    for arc in topo["arcs"]:
        x = y = 0
        points = []
        for dx, dy in arc:
            x += dx
            y += dy
            points.append((x * sx + tx, y * sy + ty))
        arcs.append(points)
    return arcs


def ring_points(ring, arcs):
    points = []
    for index in ring:
        arc = arcs[index] if index >= 0 else arcs[~index][::-1]
        points.extend(arc if not points else arc[1:])
    return points


def thin(points, min_step=0.35):
    """Drop points closer than min_step to the last kept point (keeps the shape at screen size)."""
    kept = [points[0]]
    for p in points[1:-1]:
        if abs(p[0] - kept[-1][0]) + abs(p[1] - kept[-1][1]) >= min_step:
            kept.append(p)
    kept.append(points[-1])
    return kept


def ring_path(points):
    points = thin(points)
    if len(points) < 4:
        return ""
    head = "M%.1f %.1f" % points[0]
    body = "".join("L%.1f %.1f" % p for p in points[1:-1])
    return head + body + "Z"


def main(src, dst):
    topo = json.load(open(src))
    arcs = decode_arcs(topo)
    out = []
    for geom in sorted(topo["objects"]["states"]["geometries"], key=lambda g: g["properties"]["name"]):
        name = geom["properties"]["name"]
        polys = geom["arcs"] if geom["type"] == "MultiPolygon" else [geom["arcs"]]
        d = "".join(ring_path(ring_points(ring, arcs)) for poly in polys for ring in poly)
        out.append('<path id="st-%s" data-slug="%s" data-name="%s" d="%s"/>' % (slugify(name), slugify(name), name, d))
    svg = (
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 975 610">\n'
        "<!-- US states, us-atlas 3.0.1 (ISC, Mike Bostock), from US Census Bureau cartographic boundary files (public domain). -->\n"
        + "\n".join(out)
        + "\n</svg>\n"
    )
    open(dst, "w").write(svg)
    print("wrote", dst, len(svg), "bytes,", len(out), "states")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
