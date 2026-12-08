import * as Primitive from "@radix-ui/react-tooltip";
import { useState, type ReactElement } from "react";

import { useOverlayMotion } from "../../../hooks/useOverlayMotion";

export function Tooltip({
  label,
  children,
  contentClassName,
  trackingKey = "tooltip",
}: {
  label: string;
  children: ReactElement;
  contentClassName?: string;
  trackingKey?: string;
}) {
  const [open, setOpen] = useState(false);
  const motion = useOverlayMotion(open ? "enter" : "exit", trackingKey);
  return (
    <Primitive.Root open={open} onOpenChange={setOpen}>
      <Primitive.Trigger asChild>{children}</Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content
          {...motion}
          className={["tooltip", contentClassName].filter(Boolean).join(" ")}
          sideOffset={6}
          collisionPadding={12}
        >
          {label}
          <Primitive.Arrow className="tooltip-arrow" />
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
