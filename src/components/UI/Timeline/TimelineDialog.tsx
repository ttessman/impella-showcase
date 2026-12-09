import type { CSSProperties, ReactNode } from "react";
import { IconButton } from "../Button/variants/IconButton";
import { Dialog, DialogClose } from "../Dialog/Dialog";
import type { DialogState } from "../Dialog/Dialog";
import { Icon } from "../Icon/Icon";
import "./TimelineDialog.css";

export function TimelineDialog({
  title,
  state,
  width,
  id,
  children,
  actions,
}: {
  title: string;
  state: DialogState;
  width: number;
  id?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <Dialog
      id={id}
      state={state}
      size="small"
      className="timeline-dialog timeline-surface"
      style={
        {
          "--timeline-dialog-width": width ? `${width}px` : undefined,
        } as CSSProperties
      }
      definition={{ title }}
      slots={{
        actions: (
          <DialogClose asChild>
            <IconButton
              className="timeline-dismiss"
              size="small"
              label={`Close ${title.toLowerCase()}`}
              tooltip={false}
            >
              <Icon type="close" size={16} />
            </IconButton>
          </DialogClose>
        ),
        body: children,
        footer: actions && <div className="timeline-forward">{actions}</div>,
      }}
    />
  );
}
