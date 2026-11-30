import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Drawer, DrawerContent, DrawerTitle, DrawerDescription } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import useMediaQuery from '@/hooks/useMediaQuery';
import { useI18n } from '@/i18n';
import { cn } from '@/lib/utils';

const CloseContext = createContext(() => {});

// Inside a ResponsiveDialog: closes it with its exit animation, then calls the owner's onClose.
export function useDialogClose() {
  return useContext(CloseContext);
}

const EXIT_MS = 220;

// A modal that is a centred dialog on larger screens and a bottom sheet on phones.
// Callers mount it when it should show and unmount it in onClose, as with the old modals;
// the component plays its own open and close animations around that.
// canClose=false blocks Escape, outside clicks and the close button (e.g. while saving).
export default function ResponsiveDialog({
  title, icon, description, onClose, canClose = true, wide = false, className = '', children,
}) {
  const { t } = useI18n();
  const desktop = useMediaQuery('(min-width: 640px)');
  const [open, setOpen] = useState(true);
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const close = useCallback(() => {
    setOpen(false);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => closeRef.current?.(), EXIT_MS);
  }, []);

  const onOpenChange = (next) => { if (!next && canClose) close(); };
  const guard = (e) => { if (!canClose) e.preventDefault(); };

  const Title = desktop ? DialogTitle : DrawerTitle;
  const Desc = desktop ? DialogDescription : DrawerDescription;
  const header = (
    <div className="flex items-start justify-between gap-3 pr-1">
      <div className="min-w-0">
        <Title className="text-xl font-bold text-foreground flex items-center gap-2 text-left">
          {icon}{title}
        </Title>
        {description
          ? <Desc className="text-sm text-muted-foreground mt-1 text-left">{description}</Desc>
          : <Desc className="sr-only">{title}</Desc>}
      </div>
      <Button type="button" variant="ghost" size="icon-sm" onClick={close} disabled={!canClose} aria-label={t('Close')} className="-mt-1 -mr-2 flex-shrink-0">
        <X size={18} aria-hidden="true" />
      </Button>
    </div>
  );

  return (
    <CloseContext.Provider value={close}>
      {desktop ? (
        <Dialog open={open} onOpenChange={onOpenChange}>
          <DialogContent
            hideClose
            onEscapeKeyDown={guard}
            onPointerDownOutside={guard}
            onInteractOutside={guard}
            className={cn('max-h-[90dvh] overflow-y-auto rounded-2xl gap-0', wide ? 'max-w-2xl' : 'max-w-md', className)}
          >
            {header}
            <div className="mt-4">{children}</div>
          </DialogContent>
        </Dialog>
      ) : (
        <Drawer open={open} onOpenChange={onOpenChange} dismissible={canClose}>
          <DrawerContent className={cn('max-h-[92dvh] rounded-t-3xl', className)}>
            <div className="overflow-y-auto px-5 pt-2 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
              {header}
              <div className="mt-4">{children}</div>
            </div>
          </DrawerContent>
        </Drawer>
      )}
    </CloseContext.Provider>
  );
}

// A button that closes the surrounding ResponsiveDialog with its exit animation.
export function DialogCloseButton({ children, ...props }) {
  const close = useDialogClose();
  return <Button type="button" onClick={close} {...props}>{children}</Button>;
}
