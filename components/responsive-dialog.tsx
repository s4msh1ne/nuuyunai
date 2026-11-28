"use client";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { IconX } from "@tabler/icons-react";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { useIsMobile } from "@/hooks/use-mobile";
import { cn } from "@/lib/utils";

const DrawerMode = createContext(false);

export function ResponsiveDialog({
  children,
  open,
  onOpenChange,
}: {
  children: ReactNode;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const isMobile = useIsMobile();

  return (
    <DrawerMode.Provider value={isMobile}>
      {isMobile ? (
        <Drawer onOpenChange={onOpenChange} open={open} showSwipeHandle>
          <DrawerPrimitive.VirtualKeyboardProvider>
            {children}
          </DrawerPrimitive.VirtualKeyboardProvider>
        </Drawer>
      ) : (
        <Dialog onOpenChange={onOpenChange} open={open}>
          {children}
        </Dialog>
      )}
    </DrawerMode.Provider>
  );
}

export function ResponsiveDialogContent({
  children,
  className,
  drawerClassName,
  drawerBodyClassName,
  initialFocus,
  showCloseButton = true,
}: Pick<
  ComponentProps<typeof DialogContent>,
  "children" | "className" | "initialFocus" | "showCloseButton"
> & {
  drawerClassName?: string;
  drawerBodyClassName?: string;
}) {
  if (!useContext(DrawerMode)) {
    return (
      <DialogContent
        className={className}
        initialFocus={initialFocus}
        showCloseButton={showCloseButton}
      >
        {children}
      </DialogContent>
    );
  }

  return (
    <DrawerContent
      className={cn(
        "rounded-b-none [--drawer-inset:0px] motion-reduce:transition-none data-[swipe-axis=y]:[--drawer-content-max-height:calc(100dvh-1rem)]",
        drawerClassName,
      )}
      initialFocus={initialFocus}
    >
      <div
        className={cn(
          "relative flex min-h-0 flex-1 flex-col gap-4 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]",
          drawerBodyClassName,
        )}
      >
        {children}
        {showCloseButton && (
          <DrawerClose
            render={
              <Button
                aria-label="ปิดรายละเอียด"
                className="absolute top-3 right-4"
                size="icon"
                variant="ghost"
              />
            }
          >
            <IconX />
          </DrawerClose>
        )}
      </div>
    </DrawerContent>
  );
}

export function ResponsiveDialogTrigger(
  props: Omit<ComponentProps<typeof DialogTrigger>, "handle">,
) {
  const Trigger = useContext(DrawerMode) ? DrawerTrigger : DialogTrigger;
  return <Trigger {...props} />;
}

export function ResponsiveDialogClose(
  props: ComponentProps<typeof DialogClose>,
) {
  const Close = useContext(DrawerMode) ? DrawerClose : DialogClose;
  return <Close {...props} />;
}

export function ResponsiveDialogTitle(
  props: ComponentProps<typeof DialogTitle>,
) {
  const Title = useContext(DrawerMode) ? DrawerTitle : DialogTitle;
  return <Title {...props} />;
}

export function ResponsiveDialogDescription(
  props: ComponentProps<typeof DialogDescription>,
) {
  const Description = useContext(DrawerMode)
    ? DrawerDescription
    : DialogDescription;
  return <Description {...props} />;
}
