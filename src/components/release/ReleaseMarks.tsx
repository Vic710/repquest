import type { ReactNode, SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement> & { size?: number };

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

function Mark({ size = 18, className, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} className={className} aria-hidden {...rest}>
      {children}
    </svg>
  );
}

export function TargetMark(props: IconProps) {
  return (
    <Mark {...props}>
      <circle {...stroke} cx="12" cy="12" r="8" />
      <circle {...stroke} cx="12" cy="12" r="3" />
    </Mark>
  );
}

export function BarMark(props: IconProps) {
  return (
    <Mark {...props}>
      <path {...stroke} d="M4 8h16M7 8v8M17 8v8" />
    </Mark>
  );
}

export function CheckMark(props: IconProps) {
  return (
    <Mark {...props}>
      <path {...stroke} d="M5 12.5 9.5 17 19 7" />
    </Mark>
  );
}

export function LockMark(props: IconProps) {
  return (
    <Mark {...props}>
      <rect {...stroke} x="6" y="11" width="12" height="9" rx="1.5" />
      <path {...stroke} d="M9 11V8a3 3 0 0 1 6 0v3" />
    </Mark>
  );
}
