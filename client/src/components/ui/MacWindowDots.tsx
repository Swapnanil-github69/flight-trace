interface MacWindowDotsProps {
  onClose?: () => void;
  closeLabel?: string;
  onMinimize?: () => void;
  minimizeLabel?: string;
}

/** Subtle macOS-inspired 3-dot window controls for floating map panels. */
export function MacWindowDots({
  onClose,
  closeLabel = 'Close panel',
  onMinimize,
  minimizeLabel = 'Minimize panel',
}: MacWindowDotsProps) {
  return (
    <div className="flex items-center gap-1.5" aria-hidden={!onClose && !onMinimize}>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          title={closeLabel}
          aria-label={closeLabel}
          className="h-2.5 w-2.5 rounded-full bg-[#ff5f57] ring-1 ring-black/20 transition hover:brightness-110"
        />
      ) : (
        <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57] ring-1 ring-black/20" />
      )}
      {onMinimize ? (
        <button
          type="button"
          onClick={onMinimize}
          title={minimizeLabel}
          aria-label={minimizeLabel}
          className="h-2.5 w-2.5 rounded-full bg-[#febc2e] ring-1 ring-black/20 transition hover:brightness-110"
        />
      ) : (
        <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e] ring-1 ring-black/20" />
      )}
      <span className="h-2.5 w-2.5 rounded-full bg-[#28c840] ring-1 ring-black/20" />
    </div>
  );
}
