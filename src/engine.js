// Everything heavy lives here. It is gzipped into main.js and only unpacked on first run.
import { wanim } from "@wanimjs/wanim/bridge";
import { nameArguments } from "./fixes/argnames.js";

nameArguments(wanim);

export { ITERTOOLS_PUBLIC, MATH_PUBLIC, RANDOM_PUBLIC, runPythonOnCanvas, wanim } from "@wanimjs/wanim/bridge";
