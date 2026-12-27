import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function base(props: IconProps, children: ReactNode) {
  const { size = 20, className, ...rest } = props;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      className={className}
      aria-hidden
      {...rest}
    >
      {children}
    </svg>
  );
}

export function FlameIcon(props: IconProps) {
  return base(
    props,
    <path
      {...stroke}
      d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"
    />,
  );
}

export function ShieldIcon(props: IconProps) {
  return base(props, <path {...stroke} d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3z" />);
}

export function MicIcon(props: IconProps) {
  return base(props, (
    <>
      <rect {...stroke} x="9" y="3" width="6" height="11" rx="3" />
      <path {...stroke} d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ));
}

export function CalendarIcon(props: IconProps) {
  return base(props, (
    <>
      <rect {...stroke} x="4" y="5" width="16" height="16" rx="2" />
      <path {...stroke} d="M8 3v4M16 3v4M4 10h16" />
    </>
  ));
}

export function TargetIcon(props: IconProps) {
  return base(props, (
    <>
      <circle {...stroke} cx="12" cy="12" r="9" />
      <circle {...stroke} cx="12" cy="12" r="5" />
      <circle {...stroke} cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
    </>
  ));
}

export function CubeIcon(props: IconProps) {
  return base(props, (
    <>
      <path {...stroke} d="m12 3 8 4.5v9L12 21 4 16.5v-9L12 3z" />
      <path {...stroke} d="M12 12 20 7.5M12 12v9M12 12 4 7.5" />
    </>
  ));
}

export function GitBranchIcon(props: IconProps) {
  return base(props, (
    <>
      <circle {...stroke} cx="6" cy="6" r="2.5" />
      <circle {...stroke} cx="18" cy="18" r="2.5" />
      <path {...stroke} d="M6 8.5v3a3 3 0 0 0 3 3h6a3 3 0 0 1 3 3v3" />
    </>
  ));
}

export function BarChartIcon(props: IconProps) {
  return base(props, (
    <>
      <path {...stroke} d="M4 20V10M10 20V4M16 20v-6M22 20H2" />
    </>
  ));
}

export function SlidersIcon(props: IconProps) {
  return base(props, (
    <>
      <path {...stroke} d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3" />
      <circle {...stroke} cx="4" cy="14" r="2" />
      <circle {...stroke} cx="12" cy="11" r="2" />
      <circle {...stroke} cx="20" cy="16" r="2" />
    </>
  ));
}

export function TrophyIcon(props: IconProps) {
  return base(props, (
    <>
      <path {...stroke} d="M8 5h8v4a4 4 0 0 1-8 0V5zM6 5H4v2a3 3 0 0 0 3 3M18 5h2v2a3 3 0 0 1-3 3M9 17h6M10 21h4" />
    </>
  ));
}

export function CheckCircleIcon(props: IconProps) {
  return base(props, (
    <>
      <circle {...stroke} cx="12" cy="12" r="9" />
      <path {...stroke} d="m8.5 12 2.5 2.5 4.5-5" />
    </>
  ));
}

export function VideoIcon(props: IconProps) {
  return base(props, (
    <>
      <rect {...stroke} x="3" y="6" width="14" height="12" rx="2" />
      <path {...stroke} d="m17 10 4-2v8l-4-2" />
    </>
  ));
}

export function PlayIcon(props: IconProps) {
  return base(props, <path {...stroke} d="M8 5v14l11-7-11-7z" fill="currentColor" stroke="none" />);
}

export function VolumeIcon(props: IconProps) {
  return base(props, (
    <>
      <path {...stroke} d="M11 5 6 9H3v6h3l5 4V5z" />
      <path {...stroke} d="M16 9a3 3 0 0 1 0 6M18 7a6 6 0 0 1 0 10" />
    </>
  ));
}

export function WandIcon(props: IconProps) {
  return base(props, (
    <>
      <path {...stroke} d="M15 4l5 5M3 21l9-9M13 6l5 5" />
      <path {...stroke} d="M7 14l2 2" />
    </>
  ));
}

export function HeartPulseIcon(props: IconProps) {
  return base(props, (
  <>
      <path {...stroke} d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.5-7 10-7 10z" />
      <path {...stroke} d="M8.5 11.5h2l1.5 3 2.5-5h2" />
    </>
  ));
}

export function ShareIcon(props: IconProps) {
  return base(props, (
    <>
      <circle {...stroke} cx="18" cy="5" r="2.5" />
      <circle {...stroke} cx="6" cy="12" r="2.5" />
      <circle {...stroke} cx="18" cy="19" r="2.5" />
      <path {...stroke} d="M8.5 10.5 15.5 6.5M8.5 13.5l7 4" />
    </>
  ));
}

export function ChevronRightIcon(props: IconProps) {
  return base(props, <path {...stroke} d="m9 6 6 6-6 6" />);
}

export function ChevronDownIcon(props: IconProps) {
  return base(props, <path {...stroke} d="m6 9 6 6 6-6" />);
}

export function ChevronUpIcon(props: IconProps) {
  return base(props, <path {...stroke} d="m18 15-6-6-6 6" />);
}

export function XIcon(props: IconProps) {
  return base(props, <path {...stroke} d="m6 6 12 12M18 6 6 18" />);
}

export function ZapIcon(props: IconProps) {
  return base(props, <path {...stroke} d="M13 2 4 14h7l-1 8 10-14h-7l0-6z" fill="currentColor" stroke="none" />);
}

export function RefreshIcon(props: IconProps) {
  return base(props, (
    <>
      <path {...stroke} d="M4 12a8 8 0 0 1 14-5.5M20 12a8 8 0 0 1-14 5.5" />
      <path {...stroke} d="M18 4.5V8h-3.5M6 19.5V16H9.5" />
    </>
  ));
}

export function UserIcon(props: IconProps) {
  return base(props, (
    <>
      <circle {...stroke} cx="12" cy="8" r="3.5" />
      <path {...stroke} d="M5 20c0-3.5 3.1-6 7-6s7 2.5 7 6" />
    </>
  ));
}

export function HomeIcon(props: IconProps) {
  return base(props, (
    <>
      <path {...stroke} d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-9.5z" />
    </>
  ));
}

export function StopIcon(props: IconProps) {
  return base(props, <rect fill="currentColor" x="7" y="7" width="10" height="10" rx="1.5" />);
}

export function SkipForwardIcon(props: IconProps) {
  return base(props, (
    <>
      <path {...stroke} d="M5 5v14l9-7-9-7z" fill="currentColor" stroke="none" />
      <path {...stroke} d="M18 5v14" />
    </>
  ));
}

export function VolumeOffIcon(props: IconProps) {
  return base(props, (
    <>
      <path {...stroke} d="M11 5 6 9H3v6h3l5 4V5z" />
      <path {...stroke} d="m16 9 5 5M21 9l-5 5" />
    </>
  ));
}