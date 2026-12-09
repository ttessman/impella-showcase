import type { ComponentPropsWithRef, ReactNode } from "react";
import { IconButton } from "../Button/variants/IconButton";
import { Icon } from "../Icon/Icon";
import "./TimelinePanel.css";

type TimelinePanelProps = ComponentPropsWithRef<"div"> & {
  variant?: "welcome" | "details";
  bodyProps?: ComponentPropsWithRef<"div">;
  actions?: ReactNode;
  onDismiss?: () => void;
};

export function TimelinePanel({
  variant = "details",
  children,
  className,
  bodyProps,
  actions,
  onDismiss,
  ...props
}: TimelinePanelProps) {
  const surface =
    variant === "welcome" ? "timeline-welcome" : "timeline-inspector";
  return (
    <div
      role="region"
      {...props}
      className={[surface, "timeline-surface", className]
        .filter(Boolean)
        .join(" ")}
    >
      <div key={variant} className="timeline-detail-content" {...bodyProps}>
        {children}
      </div>
      {onDismiss && (
        <IconButton
          className="timeline-dismiss"
          size="small"
          label="Close details"
          tooltip={false}
          onClick={onDismiss}
        >
          <Icon type="close" size={16} />
        </IconButton>
      )}
      {actions && (
        <footer className="timeline-footer">
          <nav className="timeline-forward" aria-label="Milestone controls">
            {actions}
          </nav>
        </footer>
      )}
    </div>
  );
}
