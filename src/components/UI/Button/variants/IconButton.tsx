import type { ComponentProps } from "react";
import { Button } from "../Button";
import { Tooltip } from "../../Tooltip/Tooltip";

type Props = Extract<ComponentProps<typeof Button>, { href?: never }> & {
  label: string;
  tooltip?: string | false;
  tooltipClassName?: string;
  tooltipTrackingKey?: string;
  onEscape?: () => void;
};
export function IconButton({
  label,
  tooltip,
  tooltipClassName,
  tooltipTrackingKey,
  className = "",
  onEscape,
  onKeyDown,
  ...props
}: Props) {
  const button = (
    <Button
      {...props}
      aria-label={label}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key === "Escape" && onEscape) {
          event.preventDefault();
          event.stopPropagation();
          onEscape();
        }
      }}
      className={`icon-button workspace-icon-button ${className}`}
    />
  );
  return tooltip === false ? (
    button
  ) : (
    <Tooltip label={tooltip ?? label} contentClassName={tooltipClassName} trackingKey={tooltipTrackingKey}>{button}</Tooltip>
  );
}
