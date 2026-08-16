import type { ReactNode } from "react";

type IconProps = { className?: string };

const base = "h-4 w-4";

function Svg({ className, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      className={className ?? base}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export const PickIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="m19 3 2 2-9 9-2-2 9-9Z" />
    <path d="m10 12-6 6v2h2l6-6" />
  </Svg>
);

export const BrushIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M9.5 14.5 4 20s3 1 5-1c1.5-1.5.5-3.5.5-3.5Z" />
    <path d="M20.5 3.5c-1 -1 -3 0 -6 3l-4 4 3 3 4-4c3-3 4-5 3-6Z" />
  </Svg>
);

export const EraserIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="m5 15 6-6 7 7-4 4H8l-3-3a1.4 1.4 0 0 1 0-2Z" />
    <path d="M14 20h6" />
  </Svg>
);

export const HandIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M9 11V5a1.5 1.5 0 0 1 3 0v6" />
    <path d="M12 11V4a1.5 1.5 0 0 1 3 0v7" />
    <path d="M15 11V6a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6v-3a1.5 1.5 0 0 1 3 0" />
  </Svg>
);

export const UndoIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M9 14 4 9l5-5" />
    <path d="M4 9h9a7 7 0 0 1 0 14h-3" />
  </Svg>
);

export const RedoIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="m15 14 5-5-5-5" />
    <path d="M20 9h-9a7 7 0 0 0 0 14h3" />
  </Svg>
);

export const DownloadIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 3v12" />
    <path d="m7 11 5 5 5-5" />
    <path d="M5 21h14" />
  </Svg>
);

export const ResetIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M3 12a9 9 0 1 0 3-6.7" />
    <path d="M3 4v5h5" />
  </Svg>
);

export const UploadIcon = (props: IconProps) => (
  <Svg {...props}>
    <path d="M12 17V5" />
    <path d="m7 10 5-5 5 5" />
    <path d="M5 21h14" />
  </Svg>
);
