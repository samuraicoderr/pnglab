import {
  type ChangeEvent,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActionButton,
  ColorField,
  Panel,
  Shortcut,
  Slider,
  ToolButton,
} from "./components/Controls";
import {
  BrushIcon,
  DownloadIcon,
  EraserIcon,
  HandIcon,
  PickIcon,
  RedoIcon,
  ResetIcon,
  UndoIcon,
  UploadIcon,
} from "./components/icons";
import { useHistory } from "./hooks/useHistory";
import { clamp, hexToRgb, rgbToHex } from "./utils/color";

type Tool = "pick" | "paint" | "erase" | "pan";
type Point = { x: number; y: number };
type View = { scale: number; x: number; y: number };

const MIN_SCALE = 0.02;
const MAX_SCALE = 64;

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);
  const readoutRef = useRef<HTMLSpanElement | null>(null);
  const originalRef = useRef<ImageData | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<Point | null>(null);
  const panRef = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const spaceRef = useRef(false);

  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [fileName, setFileName] = useState("edited");
  const [tool, setTool] = useState<Tool>("paint");
  const [brushSize, setBrushSize] = useState(24);
  const [brushColor, setBrushColor] = useState("#ff2d55");
  const [brushOpacity, setBrushOpacity] = useState(100);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [replacementColor, setReplacementColor] = useState("#ffffff");
  const [tolerance, setTolerance] = useState(0);
  const [view, setView] = useState<View>({ scale: 1, x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const [pointerInside, setPointerInside] = useState(false);
  const [message, setMessage] = useState("Upload a PNG to start editing.");

  const history = useHistory();
  const { push: pushHistory, reset: resetHistory, undo: undoStep, redo: redoStep } = history;

  const getCtx = useCallback(() => {
    return canvasRef.current?.getContext("2d", { willReadFrequently: true }) ?? null;
  }, []);

  const snapshot = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx || !canvas.width || !canvas.height) return null;
    return ctx.getImageData(0, 0, canvas.width, canvas.height);
  }, [getCtx]);

  const applySnapshot = useCallback(
    (data: ImageData | null) => {
      const canvas = canvasRef.current;
      const ctx = getCtx();
      if (!data || !canvas || !ctx) return;
      if (canvas.width !== data.width || canvas.height !== data.height) {
        canvas.width = data.width;
        canvas.height = data.height;
      }
      ctx.putImageData(data, 0, 0);
    },
    [getCtx]
  );

  /* ---------------------------------------------------------------- viewport */

  const fitToView = useCallback((width?: number, height?: number) => {
    const canvas = canvasRef.current;
    const viewport = viewportRef.current;
    const w = width ?? canvas?.width ?? 0;
    const h = height ?? canvas?.height ?? 0;
    if (!viewport || !w || !h) return;

    const rect = viewport.getBoundingClientRect();
    const scale = clamp(
      Math.min((rect.width - 56) / w, (rect.height - 56) / h),
      MIN_SCALE,
      8
    );
    setView({
      scale,
      x: (rect.width - w * scale) / 2,
      y: (rect.height - h * scale) / 2,
    });
  }, []);

  /** Zoom keeping the given viewport-local point anchored under the cursor. */
  const zoomAtLocal = useCallback((px: number, py: number, nextScale: number) => {
    setView((current) => {
      const scale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
      const ratio = scale / current.scale;
      return {
        scale,
        x: px - (px - current.x) * ratio,
        y: py - (py - current.y) * ratio,
      };
    });
  }, []);

  const zoomByFactor = useCallback(
    (factor: number, clientX?: number, clientY?: number) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      const rect = viewport.getBoundingClientRect();
      const px = clientX === undefined ? rect.width / 2 : clientX - rect.left;
      const py = clientY === undefined ? rect.height / 2 : clientY - rect.top;
      setView((current) => {
        const scale = clamp(current.scale * factor, MIN_SCALE, MAX_SCALE);
        const ratio = scale / current.scale;
        return {
          scale,
          x: px - (px - current.x) * ratio,
          y: py - (py - current.y) * ratio,
        };
      });
    },
    []
  );

  const zoomToScale = useCallback(
    (scale: number) => {
      const viewport = viewportRef.current;
      if (!viewport) return;
      const rect = viewport.getBoundingClientRect();
      zoomAtLocal(rect.width / 2, rect.height / 2, scale);
    },
    [zoomAtLocal]
  );

  // Native (non-passive) wheel listener so we can prevent page scroll while zooming.
  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const delta = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;

      if (event.shiftKey && !event.ctrlKey && !event.metaKey) {
        setView((current) => ({ ...current, x: current.x - delta }));
        return;
      }
      zoomByFactor(Math.exp(-delta * 0.0018), event.clientX, event.clientY);
    };

    viewport.addEventListener("wheel", onWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", onWheel);
  }, [zoomByFactor]);

  /* -------------------------------------------------------------- image load */

  const loadFile = useCallback(
    (file: File) => {
      const canvas = canvasRef.current;
      const ctx = getCtx();
      if (!canvas || !ctx) return;

      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        canvas.width = image.width;
        canvas.height = image.height;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(image, 0, 0);

        const base = ctx.getImageData(0, 0, canvas.width, canvas.height);
        originalRef.current = new ImageData(
          new Uint8ClampedArray(base.data),
          base.width,
          base.height
        );
        resetHistory(base);

        setImageSize({ width: image.width, height: image.height });
        setImageLoaded(true);
        setFileName(file.name.replace(/\.[^.]+$/, "") || "edited");
        setSelectedColor(null);
        setMessage(`Loaded ${image.width} × ${image.height}px.`);
        fitToView(image.width, image.height);
        URL.revokeObjectURL(url);
      };
      image.src = url;
    },
    [fitToView, getCtx, resetHistory]
  );

  function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) loadFile(file);
    event.target.value = "";
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file && file.type.startsWith("image/")) loadFile(file);
  }

  /* ------------------------------------------------------------------ paint */

  const toCanvasPoint = useCallback((clientX: number, clientY: number): Point | null => {
    const canvas = canvasRef.current;
    if (!canvas || !canvas.width) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / rect.width) * canvas.width,
      y: ((clientY - rect.top) / rect.height) * canvas.height,
    };
  }, []);

  const drawSegment = useCallback(
    (from: Point, to: Point) => {
      const ctx = getCtx();
      if (!ctx) return;

      const dx = to.x - from.x;
      const dy = to.y - from.y;
      const distance = Math.hypot(dx, dy);
      const steps = Math.max(1, Math.ceil(distance / Math.max(brushSize * 0.15, 0.5)));

      ctx.save();
      ctx.globalCompositeOperation = tool === "erase" ? "destination-out" : "source-over";
      ctx.globalAlpha = tool === "erase" ? 1 : brushOpacity / 100;
      ctx.fillStyle = brushColor;

      for (let i = 0; i <= steps; i += 1) {
        const t = i / steps;
        ctx.beginPath();
        ctx.arc(from.x + dx * t, from.y + dy * t, brushSize / 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    },
    [brushColor, brushOpacity, brushSize, getCtx, tool]
  );

  const pickColorAt = useCallback(
    (point: Point) => {
      const ctx = getCtx();
      if (!ctx) return;
      const pixel = ctx.getImageData(Math.floor(point.x), Math.floor(point.y), 1, 1).data;
      const hex = rgbToHex(pixel[0], pixel[1], pixel[2]);
      setSelectedColor(hex);
      setBrushColor(hex);
      setMessage(`Picked ${hex.toUpperCase()} (alpha ${pixel[3]}).`);
    },
    [getCtx]
  );

  /* ---------------------------------------------------------------- pointers */

  const updateOverlay = useCallback((clientX: number, clientY: number) => {
    const viewport = viewportRef.current;
    if (viewport && ringRef.current) {
      const rect = viewport.getBoundingClientRect();
      ringRef.current.style.transform = `translate3d(${clientX - rect.left}px, ${
        clientY - rect.top
      }px, 0) translate(-50%, -50%)`;
    }
    if (readoutRef.current) {
      const canvas = canvasRef.current;
      if (canvas?.width) {
        const rect = canvas.getBoundingClientRect();
        const x = Math.floor(((clientX - rect.left) / rect.width) * canvas.width);
        const y = Math.floor(((clientY - rect.top) / rect.height) * canvas.height);
        readoutRef.current.textContent = `${x}, ${y}`;
      }
    }
  }, []);

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    const wantsPan = tool === "pan" || spaceRef.current || event.button === 1;

    if (wantsPan) {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      panRef.current = { x: event.clientX, y: event.clientY, ox: view.x, oy: view.y };
      setIsPanning(true);
      return;
    }

    if (event.button !== 0 || !imageLoaded) return;
    const point = toCanvasPoint(event.clientX, event.clientY);
    if (!point) return;

    if (tool === "pick") {
      pickColorAt(point);
      return;
    }

    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    lastPointRef.current = point;
    drawSegment(point, point);
  }

  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    updateOverlay(event.clientX, event.clientY);

    const pan = panRef.current;
    if (pan) {
      setView((current) => ({
        ...current,
        x: pan.ox + (event.clientX - pan.x),
        y: pan.oy + (event.clientY - pan.y),
      }));
      return;
    }

    if (!drawingRef.current) return;
    const point = toCanvasPoint(event.clientX, event.clientY);
    if (!point) return;
    const last = lastPointRef.current ?? point;
    drawSegment(last, point);
    lastPointRef.current = point;
  }

  function endInteraction(event: ReactPointerEvent<HTMLDivElement>) {
    if (panRef.current) {
      panRef.current = null;
      setIsPanning(false);
    }
    if (drawingRef.current) {
      drawingRef.current = false;
      lastPointRef.current = null;
      pushHistory(snapshot());
      setMessage(tool === "erase" ? "Erased pixels." : "Brush stroke applied.");
    }
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  /* ------------------------------------------------------------ color tools */

  function applyColorAction(action: "remove" | "swap") {
    const canvas = canvasRef.current;
    const ctx = getCtx();
    if (!canvas || !ctx || !imageLoaded) return;
    if (!selectedColor) {
      setMessage("Pick a source color first (I).");
      return;
    }

    const source = hexToRgb(selectedColor);
    const replacement = hexToRgb(replacementColor);
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const { data } = imageData;
    const threshold = (tolerance / 100) * 441.673;
    let hits = 0;

    for (let i = 0; i < data.length; i += 4) {
      const dr = data[i] - source.r;
      const dg = data[i + 1] - source.g;
      const db = data[i + 2] - source.b;
      if (Math.sqrt(dr * dr + dg * dg + db * db) <= threshold) {
        hits += 1;
        if (action === "remove") {
          data[i + 3] = 0;
        } else {
          data[i] = replacement.r;
          data[i + 1] = replacement.g;
          data[i + 2] = replacement.b;
        }
      }
    }

    ctx.putImageData(imageData, 0, 0);
    pushHistory(snapshot());
    setMessage(
      `${action === "remove" ? "Removed" : "Swapped"} ${hits.toLocaleString()} pixels.`
    );
  }

  const undo = useCallback(() => {
    const data = undoStep();
    if (!data) {
      setMessage("Nothing left to undo.");
      return;
    }
    applySnapshot(data);
    setMessage("Undo.");
  }, [applySnapshot, undoStep]);

  const redo = useCallback(() => {
    const data = redoStep();
    if (!data) {
      setMessage("Nothing left to redo.");
      return;
    }
    applySnapshot(data);
    setMessage("Redo.");
  }, [applySnapshot, redoStep]);

  function resetToOriginal() {
    const original = originalRef.current;
    if (!original || !imageLoaded) return;
    applySnapshot(original);
    pushHistory(snapshot());
    setMessage("Restored the original upload.");
  }

  function downloadPng() {
    const canvas = canvasRef.current;
    if (!canvas || !imageLoaded) return;
    const link = document.createElement("a");
    link.download = `${fileName}-edited.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  /* --------------------------------------------------------------- shortcuts */

  useEffect(() => {
    function isTypingTarget(target: EventTarget | null) {
      const el = target as HTMLElement | null;
      if (!el) return false;
      if (el.isContentEditable || el.tagName === "TEXTAREA") return true;
      if (el.tagName === "INPUT") {
        const type = (el as HTMLInputElement).type;
        return ["text", "number", "search", "email", "url", "password"].includes(type);
      }
      return false;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (isTypingTarget(event.target)) return;
      const mod = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (mod && key === "z") {
        event.preventDefault();
        if (event.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === "y") {
        event.preventDefault();
        redo();
        return;
      }
      if (mod) return;

      if (event.code === "Space" && !spaceRef.current) {
        event.preventDefault();
        spaceRef.current = true;
        setSpaceDown(true);
        return;
      }

      switch (key) {
        case "i":
          setTool("pick");
          break;
        case "b":
          setTool("paint");
          break;
        case "e":
          setTool("erase");
          break;
        case "h":
          setTool("pan");
          break;
        case "[":
          setBrushSize((size) => clamp(size - Math.max(1, Math.round(size * 0.15)), 1, 600));
          break;
        case "]":
          setBrushSize((size) => clamp(size + Math.max(1, Math.round(size * 0.15)), 1, 600));
          break;
        case "0":
          event.preventDefault();
          fitToView();
          break;
        case "1":
          event.preventDefault();
          zoomToScale(1);
          break;
        case "+":
        case "=":
          event.preventDefault();
          zoomByFactor(1.25);
          break;
        case "-":
        case "_":
          event.preventDefault();
          zoomByFactor(0.8);
          break;
        default:
          break;
      }
    }

    function onKeyUp(event: KeyboardEvent) {
      if (event.code === "Space") {
        spaceRef.current = false;
        setSpaceDown(false);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [fitToView, redo, undo, zoomByFactor, zoomToScale]);

  /* ------------------------------------------------------------------ render */

  const paintingTool = tool === "paint" || tool === "erase";
  const panMode = tool === "pan" || spaceDown;
  const cursor = isPanning
    ? "grabbing"
    : panMode
      ? "grab"
      : imageLoaded
        ? "crosshair"
        : "default";
  const ringSize = clamp(brushSize * view.scale, 8, 4000);

  return (
    <main className="flex h-screen flex-col overflow-hidden bg-slate-950 text-slate-100">
      {/* top bar */}
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-800 bg-slate-900/70 px-4 py-3 backdrop-blur">
        <div className="mr-2">
          <h1 className="text-sm font-semibold tracking-tight">PNG Color Manipulation Tool</h1>
          <p className="text-[11px] text-slate-400">
            Pick · paint · erase · zoom · undo — built for logo cleanup
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-700 hover:bg-slate-800">
          <UploadIcon />
          Upload PNG
          <input type="file" accept="image/*" onChange={handleUpload} className="hidden" />
        </label>

        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
          <ActionButton
            onClick={undo}
            disabled={!history.canUndo}
            title="Undo (Ctrl+Z)"
            className="!border-0 !bg-transparent !px-2 !py-1 hover:!bg-slate-800"
          >
            <UndoIcon />
          </ActionButton>
          <ActionButton
            onClick={redo}
            disabled={!history.canRedo}
            title="Redo (Ctrl+Y / Ctrl+Shift+Z)"
            className="!border-0 !bg-transparent !px-2 !py-1 hover:!bg-slate-800"
          >
            <RedoIcon />
          </ActionButton>
          <span className="px-2 font-mono text-[11px] text-slate-500">
            {history.total ? `${history.step}/${history.total}` : "0/0"}
          </span>
        </div>

        <ActionButton onClick={resetToOriginal} disabled={!imageLoaded} title="Restore original">
          <ResetIcon />
          Reset
        </ActionButton>

        <div className="ml-auto flex items-center gap-3">
          <span className="hidden text-xs text-slate-400 sm:block">{message}</span>
          <ActionButton onClick={downloadPng} disabled={!imageLoaded} variant="primary">
            <DownloadIcon />
            Download PNG
          </ActionButton>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* sidebar */}
        <aside className="w-72 shrink-0 space-y-4 overflow-y-auto border-r border-slate-800 bg-slate-950/80 p-4">
          <Panel title="Tools">
            <div className="grid grid-cols-4 gap-2">
              <ToolButton
                label="Pick"
                shortcut="I"
                icon={<PickIcon />}
                active={tool === "pick"}
                onClick={() => setTool("pick")}
                disabled={!imageLoaded}
              />
              <ToolButton
                label="Paint"
                shortcut="B"
                icon={<BrushIcon />}
                active={tool === "paint"}
                onClick={() => setTool("paint")}
                disabled={!imageLoaded}
              />
              <ToolButton
                label="Erase"
                shortcut="E"
                icon={<EraserIcon />}
                active={tool === "erase"}
                onClick={() => setTool("erase")}
                disabled={!imageLoaded}
              />
              <ToolButton
                label="Pan"
                shortcut="H"
                icon={<HandIcon />}
                active={tool === "pan"}
                onClick={() => setTool("pan")}
              />
            </div>
          </Panel>

          <Panel title="Brush">
            <Slider
              label="Size"
              value={brushSize}
              min={1}
              max={600}
              suffix="px"
              disabled={!imageLoaded}
              onChange={setBrushSize}
            />
            <Slider
              label="Opacity"
              value={brushOpacity}
              min={1}
              max={100}
              suffix="%"
              disabled={!imageLoaded || tool === "erase"}
              onChange={setBrushOpacity}
            />
            <ColorField
              label="Color"
              value={brushColor}
              disabled={!imageLoaded || tool === "erase"}
              onChange={setBrushColor}
            />
            <p className="text-[11px] leading-relaxed text-slate-500">
              Erase paints transparency straight into the PNG — perfect for knocking out stray
              pixels around a logo.
            </p>
          </Panel>

          <Panel title="Color Replace">
            <div className="flex items-center gap-3">
              <div
                className="h-9 w-9 rounded-lg border border-slate-700 bg-[conic-gradient(#334155_25%,#1e293b_0_50%,#334155_0_75%,#1e293b_0)] bg-[length:12px_12px]"
                style={selectedColor ? { backgroundColor: selectedColor, backgroundImage: "none" } : undefined}
              />
              <div className="text-xs">
                <p className="text-slate-400">Selected source</p>
                <p className="font-mono text-slate-100">
                  {selectedColor ? selectedColor.toUpperCase() : "none"}
                </p>
              </div>
            </div>
            <Slider
              label="Tolerance"
              value={tolerance}
              min={0}
              max={100}
              disabled={!imageLoaded}
              onChange={setTolerance}
            />
            <ColorField
              label="Replacement"
              value={replacementColor}
              disabled={!imageLoaded}
              onChange={setReplacementColor}
            />
            <div className="grid grid-cols-2 gap-2">
              <ActionButton
                onClick={() => applyColorAction("remove")}
                disabled={!imageLoaded}
                variant="soft"
                className="justify-center"
              >
                Remove
              </ActionButton>
              <ActionButton
                onClick={() => applyColorAction("swap")}
                disabled={!imageLoaded}
                variant="soft"
                className="justify-center"
              >
                Swap
              </ActionButton>
            </div>
          </Panel>

          <Panel title="Shortcuts">
            <div className="space-y-1.5">
              <Shortcut action="Undo" keys="Ctrl+Z" />
              <Shortcut action="Redo" keys="Ctrl+Y" />
              <Shortcut action="Zoom" keys="Wheel" />
              <Shortcut action="Pan" keys="Space+Drag" />
              <Shortcut action="Fit / 100%" keys="0 / 1" />
              <Shortcut action="Brush size" keys="[ / ]" />
            </div>
          </Panel>
        </aside>

        {/* viewport */}
        <div className="relative min-w-0 flex-1">
          <div
            ref={viewportRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={endInteraction}
            onPointerCancel={endInteraction}
            onPointerEnter={() => setPointerInside(true)}
            onPointerLeave={() => setPointerInside(false)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop}
            onContextMenu={(event) => event.preventDefault()}
            className="absolute inset-0 touch-none overflow-hidden bg-[radial-gradient(circle_at_50%_0%,#1e293b,#020617_70%)]"
            style={{ cursor }}
          >
            <div
              className="absolute left-0 top-0 origin-top-left"
              style={{
                transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
                visibility: imageLoaded ? "visible" : "hidden",
              }}
            >
              <div
                style={{
                  backgroundImage:
                    "linear-gradient(45deg,#243044 25%,transparent 25%),linear-gradient(-45deg,#243044 25%,transparent 25%),linear-gradient(45deg,transparent 75%,#243044 75%),linear-gradient(-45deg,transparent 75%,#243044 75%)",
                  backgroundSize: `${16 / view.scale}px ${16 / view.scale}px`,
                  backgroundPosition: `0 0, 0 ${8 / view.scale}px, ${8 / view.scale}px -${
                    8 / view.scale
                  }px, -${8 / view.scale}px 0`,
                  backgroundColor: "#111827",
                }}
              >
                <canvas
                  ref={canvasRef}
                  className="block"
                  style={{ imageRendering: view.scale >= 2.5 ? "pixelated" : "auto" }}
                />
              </div>
            </div>

            {/* brush ring */}
            {imageLoaded && paintingTool && pointerInside && !panMode && (
              <div
                ref={ringRef}
                className="pointer-events-none absolute left-0 top-0 rounded-full"
                style={{
                  width: ringSize,
                  height: ringSize,
                  border: `1.5px solid ${tool === "erase" ? "#fb7185" : "#e2e8f0"}`,
                  boxShadow: "0 0 0 1px rgba(2,6,23,0.85), inset 0 0 0 1px rgba(2,6,23,0.85)",
                  background:
                    tool === "erase" ? "rgba(251,113,133,0.08)" : `${brushColor}22`,
                }}
              />
            )}

            {/* empty state */}
            {!imageLoaded && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 px-10 py-12 text-center">
                  <UploadIcon className="mx-auto mb-3 h-8 w-8 text-slate-500" />
                  <p className="text-sm font-medium text-slate-200">
                    Drop a PNG here or use “Upload PNG”
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Transparency is preserved end-to-end.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* zoom hud */}
          <div className="pointer-events-none absolute bottom-4 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/90 p-1 shadow-xl backdrop-blur">
            <ActionButton
              onClick={() => zoomByFactor(0.8)}
              className="pointer-events-auto !border-0 !bg-transparent !px-2.5 !py-1 hover:!bg-slate-800"
              title="Zoom out (-)"
            >
              −
            </ActionButton>
            <button
              type="button"
              onClick={() => zoomToScale(1)}
              className="pointer-events-auto min-w-16 rounded px-2 py-1 font-mono text-xs text-slate-200 hover:bg-slate-800"
              title="Reset to 100% (1)"
            >
              {Math.round(view.scale * 100)}%
            </button>
            <ActionButton
              onClick={() => zoomByFactor(1.25)}
              className="pointer-events-auto !border-0 !bg-transparent !px-2.5 !py-1 hover:!bg-slate-800"
              title="Zoom in (+)"
            >
              +
            </ActionButton>
            <span className="mx-1 h-5 w-px bg-slate-800" />
            <ActionButton
              onClick={() => fitToView()}
              disabled={!imageLoaded}
              className="pointer-events-auto !border-0 !bg-transparent !px-2.5 !py-1 text-xs hover:!bg-slate-800"
              title="Fit to screen (0)"
            >
              Fit
            </ActionButton>
          </div>

          {/* status strip */}
          <div className="pointer-events-none absolute bottom-4 right-4 rounded-lg border border-slate-800 bg-slate-900/85 px-3 py-1.5 font-mono text-[11px] text-slate-400 backdrop-blur">
            {imageLoaded ? `${imageSize.width}×${imageSize.height}` : "no image"} ·{" "}
            <span ref={readoutRef}>0, 0</span>
          </div>
        </div>
      </div>
    </main>
  );
}
