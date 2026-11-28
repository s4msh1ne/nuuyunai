import { ChatDialog } from "@/components/dialogs";
import { MapPresets } from "@/components/map-presets";

export function SiteHeader() {
  return (
    <header className="flex h-(--header-height) shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-(--header-height)">
      <div className="flex w-full min-w-0 items-center gap-1 px-1.5">
        <MapPresets />
        <div className="ml-auto flex shrink-0 items-center gap-4 max-md:fixed max-md:right-[max(0.75rem,env(safe-area-inset-right))] max-md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-md:z-10">
          <ChatDialog />
        </div>
      </div>
    </header>
  );
}
