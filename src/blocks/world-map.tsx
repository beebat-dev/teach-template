import { type GeoPermissibleObjects, geoGraticule10, geoNaturalEarth1, geoPath } from "d3-geo";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { Pick } from "./pick.tsx";
import { useWidth, widthOf } from "./plot.tsx";

type Place = { name: string; at: [longitude: number, latitude: number] };

type WorldMapProps = {
  label: string;
  /** `world-atlas/land-110m.json` for the whole world, `land-50m.json` for a part of it. */
  land: unknown;
  places: Place[];
  /** Lines between places, by their names. */
  routes?: [from: string, to: string][];
  /** The corners of the part to show. Without it the map shows the whole world. */
  part?: [southWest: Place["at"], northEast: Place["at"]];
  picked?: string;
  onPick?: (name: string) => void;
};

const NO_ROUTES: NonNullable<WorldMapProps["routes"]> = [];

/** A map of the land with places on it. It draws no borders, which differ from source to source. */
export function WorldMap({
  label,
  land,
  places,
  routes = NO_ROUTES,
  part,
  picked,
  onPick,
}: WorldMapProps) {
  const { box, width } = useWidth();
  const topology = land as Topology<{ land: GeometryCollection }>;
  const ground = feature(topology, topology.objects.land);
  const frame: GeoPermissibleObjects = part
    ? {
        type: "MultiPoint",
        coordinates: [part[0], part[1], [part[0][0], part[1][1]], [part[1][0], part[0][1]]],
      }
    : { type: "Sphere" };
  const middle = part ? (part[0][0] + part[1][0]) / 2 : 0;
  const projection = geoNaturalEarth1().rotate([-middle, 0]).fitWidth(width, frame);
  const path = geoPath(projection);
  const height = Math.ceil(path.bounds(frame)[1][1]);
  projection.clipExtent([
    [0, 0],
    [width, height],
  ]);
  const find = (name: string) => places.find((place) => place.name === name)!.at;

  return (
    <div
      ref={box}
      role="group"
      aria-label={label}
      className="relative min-w-0 overflow-hidden rounded-2xl bg-info-soft"
      style={{ height }}
    >
      <svg width={width} height={height} aria-hidden className="absolute">
        <path d={path(geoGraticule10()) ?? ""} className="fill-none stroke-background opacity-50" />
        <path d={path(ground) ?? ""} className="fill-card stroke-muted-foreground/50" />
        {routes.map(([from, to]) => (
          <path
            key={`${from} ${to}`}
            d={path({ type: "LineString", coordinates: [find(from), find(to)] }) ?? ""}
            className="fill-none stroke-(--chart-2) stroke-2"
          />
        ))}
        {places.map(({ name, at }) => {
          const [x, y] = projection(at)!;
          return (
            <circle
              key={name}
              cx={x}
              cy={y}
              r={5}
              className="fill-(--chart-1) stroke-card stroke-2"
            />
          );
        })}
      </svg>
      {places.map(({ name, at }) => {
        const [x, y] = projection(at)!;
        const wide = widthOf(name) + 20;
        const style = { left: x + 10 + wide > width ? x - wide - 10 : x + 10, top: y - 14 };
        return onPick ? (
          <Pick
            key={name}
            picked={picked === name}
            onClick={() => onPick(name)}
            className="absolute px-2 py-0.5 whitespace-nowrap"
            style={style}
          >
            {name}
          </Pick>
        ) : (
          <span
            key={name}
            className="absolute rounded-lg bg-card px-1.5 py-0.5 text-sm leading-tight font-bold whitespace-nowrap"
            style={style}
          >
            {name}
          </span>
        );
      })}
    </div>
  );
}
