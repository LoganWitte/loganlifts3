'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';

export type TimeChartPoint = {
    time: number; // Milliseconds, as returned by 'Date.getTime()'
    value: number; // In the displayed unit
    label: string; // Displayed when the point is selected, e.g. "123.75lb"
    detail?: string; // Extra text beside the label, e.g. "110.00lb × 5"
    note?: ReactNode; // Displayed below the chart when the point is selected
};

interface TimeChartProps {
    points: TimeChartPoint[]; // Oldest first, with at least one point & no two at the same time
    unit: string; // e.g. "lb"
    name: string; // What the chart shows, for screen readers
    // The point last clicked, tapped, or reached with the arrow keys. It stays selected until another is, except while
    // hovering over another point. null (or a time without a point) uses the latest point.
    heldTime: number | null;
    onHold: (point: TimeChartPoint) => void;
}

const HEIGHT = 240;
const MARGIN = { top: 12, right: 16, bottom: 28, left: 52 };
const LINE_COLOR = '#c2410c'; // orange-700 (tailwinds color palette), as the navbar's orange is too light on white
const GRID_COLOR = '#e7e5e4'; // stone-200
const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_DOTTED_POINTS = 40; // With more points than this, only the line & the selected point are drawn

// Round numbers covering the values, e.g. 103 to 127 -> [100, 110, 120, 130]
function getValueTicks(min: number, max: number): number[] {
    const range = Math.max(max - min, Math.abs(max) * 0.05, 1);
    const roughStep = range / 4;
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const step = [1, 2, 5, 10].map((multiple) => multiple * magnitude).find((candidate) => candidate >= roughStep)!;

    const first = Math.floor(min / step);
    const last = Math.max(Math.ceil(max / step), first + 1);
    // Rounded, as adding up decimal steps isn't exact
    return Array.from({ length: last - first + 1 }, (_, i) => Math.round((first + i) * step * 100) / 100);
}

// Up to 'count' evenly spaced times, without repeating a day
function getTimeTicks(min: number, max: number, count: number): number[] {
    const intervals = Math.min(count - 1, Math.floor((max - min) / DAY_MS));
    if (intervals < 1) return min === max ? [min] : [min, max];
    return Array.from({ length: intervals + 1 }, (_, i) => min + ((max - min) * i) / intervals);
}

// Line chart of a value over time. The point nearest to the mouse or finger is displayed, & stays selected after a click or tap.
// The arrow keys also move through the points. Its value is displayed above the chart, where a finger doesn't cover it.
const TimeChart = ({ points, unit, name, heldTime, onHold }: TimeChartProps) => {
    // The chart is drawn at its actual size, so its text stays readable on phones
    const containerRef = useRef<HTMLDivElement>(null);
    const [width, setWidth] = useState(0);
    useEffect(() => {
        const container = containerRef.current;
        if (container === null) return;
        const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
        observer.observe(container);
        return () => observer.disconnect();
    }, []);

    const lastIndex = points.length - 1;
    const foundIndex = points.findIndex((point) => point.time === heldTime);
    const heldIndex = foundIndex === -1 ? lastIndex : foundIndex;
    const [hoveredIndex, setHoveredIndex] = useState<number | null>(null); // Temporarily replaces the held point
    const index = hoveredIndex === null ? heldIndex : Math.min(hoveredIndex, lastIndex);
    const selected = points[index];
    const hasNotes = points.some((point) => point.note !== undefined);

    const values = points.map((point) => point.value);
    const valueTicks = getValueTicks(Math.min(...values), Math.max(...values));
    const [minValue, maxValue] = [valueTicks[0], valueTicks[valueTicks.length - 1]];
    const [minTime, maxTime] = [points[0].time, points[lastIndex].time];

    const plotWidth = Math.max(width - MARGIN.left - MARGIN.right, 0);
    const plotHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
    // A single point is centered
    const getX = (time: number) =>
        MARGIN.left + (maxTime === minTime ? 0.5 : (time - minTime) / (maxTime - minTime)) * plotWidth;
    const getY = (value: number) => MARGIN.top + (1 - (value - minValue) / (maxValue - minValue)) * plotHeight;

    const timeTicks = getTimeTicks(minTime, maxTime, Math.max(2, Math.min(5, Math.floor(plotWidth / 90))));
    const showYear = new Date(minTime).getFullYear() !== new Date(maxTime).getFullYear();
    const formatTick = (time: number) =>
        new Date(time).toLocaleDateString(
            undefined,
            // The day doesn't matter over a long time, but is needed to tell ticks apart over a short one
            maxTime - minTime > 365 * DAY_MS
                ? { month: 'short', year: 'numeric' }
                : { month: 'short', day: 'numeric', ...(showYear ? { year: '2-digit' } : {}) },
        );
    const formatDate = (time: number) => new Date(time).toLocaleDateString(undefined, { dateStyle: 'medium' });

    function getNearest(e: React.PointerEvent<HTMLDivElement>): number {
        const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
        let nearest = 0;
        points.forEach((point, i) => {
            if (Math.abs(getX(point.time) - x) < Math.abs(getX(points[nearest].time) - x)) nearest = i;
        });
        return nearest;
    }

    function handleKeyDown(e: React.KeyboardEvent) {
        const newIndex = {
            ArrowLeft: index - 1,
            ArrowDown: index - 1,
            ArrowRight: index + 1,
            ArrowUp: index + 1,
            Home: 0,
            End: lastIndex,
        }[e.key];
        if (newIndex === undefined) return;
        e.preventDefault(); // Stops the page from scrolling
        setHoveredIndex(null);
        onHold(points[Math.min(Math.max(newIndex, 0), lastIndex)]);
    }

    const x = getX(selected.time);

    return (
        <div className="flex w-full flex-col">
            <div className="mb-1 flex flex-col items-center text-center">
                <span className="text-xl font-bold">{selected.label}</span>
                <span className="text-sm text-stone-600">
                    {selected.detail !== undefined && `${selected.detail}, `}
                    {formatDate(selected.time)}
                </span>
            </div>

            <div
                ref={containerRef}
                role="slider"
                aria-label={name}
                aria-valuemin={1}
                aria-valuemax={points.length}
                aria-valuenow={index + 1}
                aria-valuetext={`${formatDate(selected.time)}: ${selected.label}`}
                tabIndex={0}
                className="w-full touch-pan-y select-none hover:cursor-pointer"
                style={{ height: HEIGHT }}
                onPointerDown={(e) => setHoveredIndex(getNearest(e))}
                onPointerMove={(e) => setHoveredIndex(getNearest(e))}
                onPointerUp={(e) => {
                    if (e.button === 0) onHold(points[getNearest(e)]);
                }}
                onPointerLeave={() => setHoveredIndex(null)}
                onPointerCancel={() => setHoveredIndex(null)} // e.g. the page started scrolling
                onKeyDown={handleKeyDown}
            >
                {width > 0 && (
                    <svg width={width} height={HEIGHT} aria-hidden="true" className="block">
                        {valueTicks.map((tick) => (
                            <g key={tick}>
                                <line
                                    x1={MARGIN.left}
                                    x2={width - MARGIN.right}
                                    y1={getY(tick)}
                                    y2={getY(tick)}
                                    stroke={GRID_COLOR}
                                />
                                <text
                                    x={MARGIN.left - 8}
                                    y={getY(tick)}
                                    textAnchor="end"
                                    dominantBaseline="middle"
                                    className="fill-stone-600 text-xs"
                                >
                                    {tick}
                                    {unit}
                                </text>
                            </g>
                        ))}
                        {timeTicks.map((tick, i) => (
                            <text
                                key={tick}
                                x={getX(tick)}
                                y={HEIGHT - 8}
                                // The first & last are kept within the chart
                                textAnchor={
                                    timeTicks.length === 1
                                        ? 'middle'
                                        : i === 0
                                          ? 'start'
                                          : i === timeTicks.length - 1
                                            ? 'end'
                                            : 'middle'
                                }
                                className="fill-stone-600 text-xs"
                            >
                                {formatTick(tick)}
                            </text>
                        ))}

                        {/* Selected point's line, behind the data */}
                        <line x1={x} x2={x} y1={MARGIN.top} y2={MARGIN.top + plotHeight} stroke="#a8a29e" />

                        <polyline
                            points={points.map((point) => `${getX(point.time)},${getY(point.value)}`).join(' ')}
                            fill="none"
                            stroke={LINE_COLOR}
                            strokeWidth={2}
                            strokeLinejoin="round"
                            strokeLinecap="round"
                        />
                        {points.length <= MAX_DOTTED_POINTS &&
                            points.map((point) => (
                                <circle
                                    key={point.time}
                                    cx={getX(point.time)}
                                    cy={getY(point.value)}
                                    r={4}
                                    fill={LINE_COLOR}
                                    stroke="white"
                                    strokeWidth={2}
                                />
                            ))}
                        {/* Marks the held point while another is hovered over */}
                        {index !== heldIndex && (
                            <circle
                                cx={getX(points[heldIndex].time)}
                                cy={getY(points[heldIndex].value)}
                                r={6}
                                fill="white"
                                stroke={LINE_COLOR}
                                strokeWidth={2}
                            />
                        )}
                        <circle
                            cx={x}
                            cy={getY(selected.value)}
                            r={7}
                            fill={LINE_COLOR}
                            stroke="white"
                            strokeWidth={2}
                        />
                    </svg>
                )}
            </div>

            {/* Always the same height, so the page doesn't move while hovering between points with & without a note */}
            {hasNotes && (
                <div
                    role="region"
                    aria-label="Note"
                    tabIndex={0} // So a long note can be scrolled by keyboard
                    className="mt-1 h-20 overflow-y-auto border-t border-stone-300"
                >
                    {selected.note ?? <p className="mt-1 text-center text-sm text-stone-600">No note.</p>}
                </div>
            )}
        </div>
    );
};

export default TimeChart;
