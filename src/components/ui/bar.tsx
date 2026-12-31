import { cn } from "@/lib/utils";

export interface BarProps {
  value: number;
  className?: string;
  /**
   * A tick at this percentage, such as a target to compare `value` with. Its
   * background-coloured sides keep it visible over the filled bar and the
   * empty track alike.
   */
  marker?: number;
  /**
   * A segment right after `value`, in the colour `owedTone` gives: its width as
   * a percentage of the bar, such as a goal's spending ahead of its funding.
   */
  owed?: number;
  /**
   * The colour of `owed`: a neutral grey darker than the track, or a lighter
   * amber than `overspent`.
   */
  owedTone?: "amber" | "neutral";
  /**
   * A segment in the amber of warning text, after `value` and `owed`: its width
   * as a percentage of the bar, such as a goal's spending past its target.
   * The segments together fill at most the whole bar.
   */
  overspent?: number;
  /**
   * The start of `value` drawn in a paler shade of it: its width as a
   * percentage of the bar, at most `value`, such as what a goal has spent of
   * its funding.
   */
  spent?: number;
  "aria-label"?: string;
  /** Read in place of the percentage, as for a bar with several segments. */
  "aria-valuetext"?: string;
}

const clamp = (percent: number) => Math.min(100, Math.max(0, percent));

export function Bar({
  value,
  className,
  marker,
  owed = 0,
  owedTone = "neutral",
  overspent = 0,
  spent = 0,
  "aria-label": ariaLabel,
  "aria-valuetext": ariaValueText,
}: BarProps) {
  const clampedValue = clamp(value);
  const spentWidth = Math.min(clamp(spent), clampedValue);
  const owedWidth = Math.min(clamp(owed), 100 - clampedValue);
  const overspentWidth = Math.min(
    clamp(overspent),
    100 - clampedValue - owedWidth,
  );
  return (
    <div
      className={cn(
        "relative flex h-2 w-full overflow-hidden rounded-full bg-muted",
        className,
      )}
    >
      <div
        className={cn(
          "flex h-full shrink-0 overflow-hidden rounded-full transition-all",
          // A spent part is drawn over the track, so it shows paler.
          spentWidth === 0 && "bg-primary",
          owedWidth + overspentWidth > 0 && "rounded-r-none",
        )}
        style={{ width: `${clampedValue}%` }}
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuenow={clampedValue}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={ariaValueText}
      >
        {spentWidth > 0 && (
          <div
            data-testid="bar-spent"
            aria-hidden="true"
            className={cn(
              "h-full min-w-1 shrink-0 bg-primary/40 transition-all",
              spentWidth < clampedValue && "border-r-2 border-background",
            )}
            style={{ width: `${(spentWidth / clampedValue) * 100}%` }}
          />
        )}
        {spentWidth > 0 && spentWidth < clampedValue && (
          <div aria-hidden="true" className="h-full grow bg-primary" />
        )}
      </div>
      {owedWidth > 0 && (
        <div
          data-testid="bar-owed"
          aria-hidden="true"
          className={cn(
            "h-full rounded-full transition-all min-w-1",
            owedTone === "amber"
              ? "bg-amber-400 dark:bg-amber-200"
              : "bg-muted-foreground/60",
            clampedValue > 0 && "rounded-l-none border-l-2 border-background",
            overspentWidth > 0 && "rounded-r-none",
          )}
          style={{ width: `${owedWidth}%` }}
        />
      )}
      {overspentWidth > 0 && (
        <div
          data-testid="bar-overspent"
          aria-hidden="true"
          className={cn(
            "h-full rounded-full bg-amber-700 transition-all dark:bg-amber-400 min-w-1",
            clampedValue + owedWidth > 0 &&
              "rounded-l-none border-l-2 border-background",
          )}
          style={{ width: `${overspentWidth}%` }}
        />
      )}
      {marker !== undefined && (
        <div
          data-testid="bar-marker"
          aria-hidden="true"
          className="absolute inset-y-0 box-content w-0.5 -translate-x-1/2 border-x-2 border-background bg-foreground"
          style={{ left: `${clamp(marker)}%` }}
        />
      )}
    </div>
  );
}
