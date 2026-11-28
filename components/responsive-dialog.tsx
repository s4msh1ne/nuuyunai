"use client";

import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  useContext,
} from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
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
        "w-full rounded-b-none [--drawer-inset:0px] motion-reduce:transition-none data-[swipe-axis=y]:[--drawer-content-max-height:calc(100dvh-1rem)]",
        drawerClassName,
      )}
    >
      <div
        className={cn(
          "flex min-h-0 min-w-0 flex-1 flex-col gap-4 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]",
          drawerBodyClassName,
        )}
      >
        {children}
        <DrawerClose className="sr-only focus-visible:not-sr-only focus-visible:self-end">
          ปิดหน้าต่าง
        </DrawerClose>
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
  return useContext(DrawerMode) ? null : <DialogClose {...props} />;
}

export function ResponsiveDialogHeader({
  className,
  ...props
}: ComponentProps<typeof DialogHeader>) {
  return useContext(DrawerMode) ? (
    <DrawerHeader className={cn("w-full gap-1.5 p-0", className)} {...props} />
  ) : (
    <DialogHeader className={className} {...props} />
  );
}

export function ResponsiveDialogTitle(
  props: ComponentProps<typeof DialogTitle>,
) {
  const Title = useContext(DrawerMode) ? DrawerTitle : DialogTitle;
  return <Title {...props} />;
}

export function ResponsiveDialogFooter(
  props: ComponentProps<typeof DrawerFooter>,
) {
  const Footer = useContext(DrawerMode) ? DrawerFooter : DialogFooter;
  return <Footer {...props} />;
}

export function ResponsiveDialogDescription(
  props: ComponentProps<typeof DialogDescription>,
) {
  const Description = useContext(DrawerMode)
    ? DrawerDescription
    : DialogDescription;
  return <Description {...props} />;
}
